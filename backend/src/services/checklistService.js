export const CHECKLIST_DISCLAIMER =
  'Document organization check only: this checklist verifies whether expected commercial records have been uploaded into MSEReady. It does not constitute legal advice and does not determine legal eligibility or guarantee recovery.';

export const CHECKLIST_RULES = [
  {
    key: 'purchase_order',
    category: 'Purchase Order',
    label: 'Purchase Order / Work Order',
    importance: 'Core',
    guidance: 'Signed or buyer-issued purchase order or email work confirmation.',
  },
  {
    key: 'invoice',
    category: 'Invoice',
    label: 'Tax Invoice',
    importance: 'Core',
    guidance: 'GST or commercial tax invoice matching the claimed amount and due date.',
  },
  {
    key: 'dispatch',
    categories: ['Delivery Challan', 'E-way Bill'],
    category: 'Delivery Challan',
    label: 'Dispatch Record (Delivery Challan / E-way Bill)',
    importance: 'Supporting',
    guidance: 'Delivery challan, lorry receipt, or GST e-way bill showing dispatch of goods.',
  },
  {
    key: 'delivery_proof',
    category: 'Delivery Proof',
    label: 'Delivery Proof / POD',
    importance: 'Core',
    guidance: 'Signed proof of delivery, courier POD, or service completion note.',
  },
  {
    key: 'buyer_acknowledgement',
    category: 'Buyer Acknowledgement',
    label: 'Buyer Acknowledgement',
    importance: 'Core',
    guidance: 'GRN, stamped invoice copy, or written email acceptance from buyer.',
  },
  {
    key: 'payment_proof',
    category: 'Payment Proof',
    label: 'Payment / Partial Receipt Proof',
    importance: 'Conditional',
    guidance: 'Bank advice, UTR receipt, or ledger extract (required when partial payments exist).',
  },
  {
    key: 'correspondence',
    category: 'Email Correspondence',
    label: 'Follow-up Correspondence',
    importance: 'Supporting',
    guidance: 'Written payment reminders, follow-up emails, or buyer response threads.',
  },
];

export function evaluateDocumentChecklist({ transaction, documents = [], payments = [] }) {
  const activeDocs = documents.filter((d) => !d.isDeleted);
  const docsByCategory = new Map();

  for (const doc of activeDocs) {
    if (!docsByCategory.has(doc.category)) {
      docsByCategory.set(doc.category, []);
    }
    docsByCategory.get(doc.category).push(doc);
  }

  const hasPartialOrPaid =
    Number(transaction?.paymentReceivedAmount || 0) > 0 || payments.length > 0;

  const items = CHECKLIST_RULES.map((rule) => {
    const categoriesToCheck = rule.categories || [rule.category];
    const matchedDocs = categoriesToCheck.flatMap((cat) => docsByCategory.get(cat) || []);

    let status = matchedDocs.length > 0 ? 'Available' : 'Missing';
    let applicable = true;

    if (rule.key === 'payment_proof' && !hasPartialOrPaid && matchedDocs.length === 0) {
      status = 'Not Required Yet';
      applicable = false;
    }

    return {
      key: rule.key,
      label: rule.label,
      category: rule.category,
      categoriesChecked: categoriesToCheck,
      importance: rule.importance,
      guidance: rule.guidance,
      status,
      applicable,
      documentCount: matchedDocs.length,
      documents: matchedDocs.map((d) => ({
        id: d._id,
        title: d.title,
        originalFilename: d.originalFilename,
        category: d.category,
        createdAt: d.createdAt,
      })),
    };
  });

  const applicableItems = items.filter((i) => i.applicable);
  const completedCount = applicableItems.filter((i) => i.status === 'Available').length;
  const missingItems = applicableItems.filter((i) => i.status === 'Missing');
  const completenessPercentage =
    applicableItems.length > 0
      ? Math.round((completedCount / applicableItems.length) * 100)
      : 0;

  const categoryBreakdown = Array.from(docsByCategory.entries()).map(([category, docs]) => ({
    category,
    count: docs.length,
  }));

  return {
    completenessPercentage,
    completedCount,
    totalApplicableCount: applicableItems.length,
    completeDocuments: applicableItems.filter((i) => i.status === 'Available').map((i) => i.label),
    missingDocuments: missingItems.map((i) => i.label),
    items,
    categoryBreakdown,
    totalUploadedDocuments: activeDocs.length,
    disclaimer: CHECKLIST_DISCLAIMER,
  };
}
