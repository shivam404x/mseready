import { Document, DOCUMENT_CATEGORIES } from '../models/Document.js';
import { Transaction } from '../models/Transaction.js';
import { TimelineEvent } from '../models/TimelineEvent.js';
import { getAccessibleBusinessContext } from '../middleware/rbac.js';
import { validateUploadedFilesMagicBytes } from '../middleware/upload.js';
import {
  uploadPrivateObject,
  generateSignedAccessUrl,
  verifySignedDownloadToken,
  readPrivateObjectBuffer,
  deletePrivateObject,
} from '../services/storageService.js';
import { recordAuditLog } from '../services/auditService.js';

export async function listDocuments(req, res, next) {
  try {
    const ctx = await getAccessibleBusinessContext(req.user);
    const {
      businessId,
      transactionId,
      category = '',
      search = '',
      page = 1,
      limit = 25,
    } = req.query;

    if (businessId && !ctx.businessIds.includes(businessId)) {
      return res.status(403).json({ success: false, error: 'Access denied for this business.' });
    }

    const filter = {
      businessId: { $in: businessId ? [businessId] : ctx.businessIds },
      isDeleted: false,
    };

    if (transactionId) filter.transactionId = transactionId;
    if (category && category !== 'ALL') filter.category = category;
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { originalFilename: regex }, { category: regex }];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

    const [documents, total] = await Promise.all([
      Document.find(filter)
        .select('+replaceHistory')
        .populate('transactionId', 'transactionCode invoiceNumber status')
        .populate('businessId', 'legalName tradeName')
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Document.countDocuments(filter),
    ]);

    // Never return raw storageKeys to frontend
    const sanitized = documents.map((d) => ({
      ...d,
      replaceHistory: (d.replaceHistory || []).map((h) => ({
        version: h.version,
        originalFilename: h.originalFilename,
        mimeType: h.mimeType,
        sizeBytes: h.sizeBytes,
        replacedAt: h.replacedAt,
      })),
    }));

    return res.json({
      success: true,
      data: {
        documents: sanitized,
        categories: DOCUMENT_CATEGORIES,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadDocuments(req, res, next) {
  try {
    const { transactionId, category, notes = '' } = req.body;
    const files = req.files || [];

    if (!transactionId) {
      return res.status(400).json({ success: false, error: 'transactionId is required.' });
    }
    if (!DOCUMENT_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, error: 'Invalid document category.' });
    }
    if (files.length === 0) {
      return res.status(400).json({ success: false, error: 'Please select at least one file.' });
    }

    validateUploadedFilesMagicBytes(files);

    const tx = await Transaction.findById(transactionId);
    if (!tx) {
      return res.status(404).json({ success: false, error: 'Transaction not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(tx.businessId));
    if (!access || (!access.isOwner && !access.permissions?.uploadDocuments)) {
      return res.status(403).json({
        success: false,
        error: 'Permission denied to upload documents to this transaction.',
      });
    }

    const createdDocs = [];
    for (const file of files) {
      const normalizedMime = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
      const stored = await uploadPrivateObject({
        businessId: tx.businessId,
        transactionId: tx._id,
        originalFilename: file.originalname,
        mimeType: normalizedMime,
        buffer: file.buffer,
      });

      const doc = await Document.create({
        businessId: tx.businessId,
        transactionId: tx._id,
        uploadedBy: req.user._id,
        category,
        title: req.body.title?.trim() || file.originalname.replace(/\.[^/.]+$/, ''),
        originalFilename: file.originalname,
        mimeType: normalizedMime,
        sizeBytes: file.size,
        storageDriver: stored.storageDriver,
        storageKey: stored.storageKey,
        sha256: stored.sha256,
        notes,
      });

      await TimelineEvent.create({
        businessId: tx.businessId,
        transactionId: tx._id,
        createdBy: req.user._id,
        eventType: 'Additional document uploaded',
        title: `${category} uploaded: ${doc.title}`,
        description: `Uploaded ${file.originalname} (${Math.max(1, Math.round(file.size / 1024))} KB).`,
        eventDate: new Date(),
        relatedDocumentId: doc._id,
      });

      createdDocs.push(doc);
    }

    await recordAuditLog({
      req,
      businessId: tx.businessId,
      action: 'DOCUMENTS_UPLOADED',
      entityType: 'Document',
      entityId: createdDocs.map((d) => d._id).join(','),
      summary: `Uploaded ${createdDocs.length} ${category} file(s) for ${tx.transactionCode}`,
    });

    const responseDocs = await Document.find({
      _id: { $in: createdDocs.map((d) => d._id) },
    })
      .populate('uploadedBy', 'name email')
      .lean();

    return res.status(201).json({
      success: true,
      data: { documents: responseDocs },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDocumentMetadata(req, res, next) {
  try {
    const doc = await Document.findOne({ _id: req.params.id, isDeleted: false });
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(doc.businessId));
    if (!access || (!access.isOwner && !access.permissions?.uploadDocuments)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    if (req.body.title !== undefined) doc.title = req.body.title;
    if (req.body.category !== undefined) doc.category = req.body.category;
    if (req.body.notes !== undefined) doc.notes = req.body.notes;
    await doc.save();

    await recordAuditLog({
      req,
      businessId: doc.businessId,
      action: 'DOCUMENT_RENAMED',
      entityType: 'Document',
      entityId: doc._id,
      summary: `Updated metadata for document ${doc.title}`,
    });

    return res.json({ success: true, data: { document: doc } });
  } catch (err) {
    return next(err);
  }
}

export async function replaceDocumentFile(req, res, next) {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: 'Replacement file is required.' });
    }

    validateUploadedFilesMagicBytes([file]);

    const doc = await Document.findOne({ _id: req.params.id, isDeleted: false }).select(
      '+storageKey +replaceHistory'
    );
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(doc.businessId));
    if (!access || (!access.isOwner && !access.permissions?.uploadDocuments)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    const normalizedMime = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
    const stored = await uploadPrivateObject({
      businessId: doc.businessId,
      transactionId: doc.transactionId,
      originalFilename: file.originalname,
      mimeType: normalizedMime,
      buffer: file.buffer,
    });

    doc.replaceHistory.push({
      version: doc.version,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      storageDriver: doc.storageDriver,
      storageKey: doc.storageKey,
      replacedAt: new Date(),
      replacedBy: req.user._id,
    });

    doc.version = (doc.version || 1) + 1;
    doc.originalFilename = file.originalname;
    doc.mimeType = normalizedMime;
    doc.sizeBytes = file.size;
    doc.storageDriver = stored.storageDriver;
    doc.storageKey = stored.storageKey;
    doc.sha256 = stored.sha256;
    await doc.save();

    await TimelineEvent.create({
      businessId: doc.businessId,
      transactionId: doc.transactionId,
      createdBy: req.user._id,
      eventType: 'Additional document uploaded',
      title: `Replaced ${doc.category} (${doc.title}) → v${doc.version}`,
      description: `New file: ${file.originalname}. Previous version preserved in history.`,
      eventDate: new Date(),
      relatedDocumentId: doc._id,
    });

    await recordAuditLog({
      req,
      businessId: doc.businessId,
      action: 'DOCUMENT_REPLACED',
      entityType: 'Document',
      entityId: doc._id,
      summary: `Replaced document ${doc.title} with version v${doc.version}`,
    });

    const safeDoc = await Document.findById(doc._id).populate('uploadedBy', 'name email').lean();
    return res.json({ success: true, data: { document: safeDoc } });
  } catch (err) {
    return next(err);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    const doc = await Document.findOne({ _id: req.params.id, isDeleted: false }).select(
      '+storageKey +replaceHistory'
    );
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    const access = ctx.permissionsByBusiness.get(String(doc.businessId));
    if (!access || (!access.isOwner && !access.permissions?.uploadDocuments)) {
      return res.status(403).json({ success: false, error: 'Permission denied.' });
    }

    await deletePrivateObject({ storageDriver: doc.storageDriver, storageKey: doc.storageKey });
    for (const prev of doc.replaceHistory || []) {
      await deletePrivateObject({
        storageDriver: prev.storageDriver,
        storageKey: prev.storageKey,
      });
    }

    doc.isDeleted = true;
    doc.deletedAt = new Date();
    await doc.save();

    await recordAuditLog({
      req,
      businessId: doc.businessId,
      action: 'DOCUMENT_DELETED',
      entityType: 'Document',
      entityId: doc._id,
      summary: `Deleted document ${doc.title} (${doc.category})`,
    });

    return res.json({ success: true, message: 'Document deleted safely.' });
  } catch (err) {
    return next(err);
  }
}

export async function getSignedDocumentAccessUrl(req, res, next) {
  try {
    const doc = await Document.findOne({ _id: req.params.id, isDeleted: false }).select(
      '+storageKey'
    );
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    const ctx = await getAccessibleBusinessContext(req.user);
    if (!ctx.businessIds.includes(String(doc.businessId))) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You cannot access private documents for this business.',
      });
    }

    const disposition = req.query.disposition === 'inline' ? 'inline' : 'attachment';
    const signed = await generateSignedAccessUrl({
      document: doc,
      userId: req.user._id,
      disposition,
    });

    return res.json({
      success: true,
      data: {
        signedUrl: signed.url,
        expiresInSeconds: signed.expiresInSeconds,
        expiresAt: signed.expiresAt,
        mimeType: doc.mimeType,
        originalFilename: doc.originalFilename,
        title: doc.title,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function serveSignedLocalDocument(req, res, next) {
  try {
    const verified = verifySignedDownloadToken(req.params.token);
    if (!verified) {
      return res.status(403).json({
        success: false,
        error: 'Signed document URL is invalid or has expired.',
      });
    }

    const doc = await Document.findOne({ _id: verified.docId, isDeleted: false }).select(
      '+storageKey'
    );
    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    const buffer = await readPrivateObjectBuffer({
      storageDriver: doc.storageDriver,
      storageKey: doc.storageKey,
    });

    const safeName = doc.originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `${verified.disp}; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
}
