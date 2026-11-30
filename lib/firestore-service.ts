import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  CommissionPayoutsMap,
  MonthlyGoalsMap,
  Sale,
  Seller,
  SellerStatus,
} from '@/types/finance';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '@/lib/firebase';
import { InitialStoreData } from '@/lib/storage';
import { SaleSubmitPayload } from '@/components/SaleForm';
import { generateId } from '@/lib/format';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return generateId(fallbackPrefix);
}

function sanitizePeriodDocSlug(periodKey: string): string {
  return periodKey.replace(/[^0-9-]/g, '');
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const payload = {
      uid: user.uid,
      email: (user.email ?? '').slice(0, 200),
      displayName: (user.displayName ?? '').slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: payload.email,
        displayName: payload.displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserSellers(
  uid: string,
  onData: (sellers: Seller[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sellers'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Seller[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          status: d.status === 'inativo' ? 'inativo' : 'ativo',
          createdAt: timestampToIso(d.createdAt),
        };
      });
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, 'sellers');
    }
  );
}

export function subscribeUserSales(
  uid: string,
  onData: (sales: Sale[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sales'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Sale[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          date: String(d.date ?? ''),
          productName: String(d.productName ?? ''),
          quantity: Number(d.quantity ?? 1),
          unitPrice: Number(d.unitPrice ?? 0),
          grossTotal: Number(d.grossTotal ?? 0),
          discountMode: d.discountMode === 'percent' ? 'percent' : 'currency',
          discountInput: Number(d.discountInput ?? 0),
          discountAmount: Number(d.discountAmount ?? 0),
          finalTotal: Number(d.finalTotal ?? 0),
          paymentMethod: d.paymentMethod ?? 'Pix',
          sellerId: String(d.sellerId ?? ''),
          sellerName: String(d.sellerName ?? ''),
          commissionRate: Number(d.commissionRate ?? 0.05),
          commissionAmount: Number(d.commissionAmount ?? 0),
          notes: d.notes ? String(d.notes) : undefined,
          createdAt: timestampToIso(d.createdAt),
        };
      });
      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, 'sales');
    }
  );
}

export function subscribeUserGoals(
  uid: string,
  onStoreGoals: (storeGoals: Record<string, number>) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'goals'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, number> = {};
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const pk = String(d.periodKey ?? '');
        if (/^\d{4}-\d{2}$/.test(pk)) {
          map[pk] = Number(d.storeGoal ?? 0);
        }
      }
      onStoreGoals(map);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, 'goals');
    }
  );
}

export function subscribeUserSellerGoals(
  uid: string,
  onSellerGoals: (sellerGoalsByPeriod: Record<string, Record<string, number>>) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'sellerGoals'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, Record<string, number>> = {};
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const pk = String(d.periodKey ?? '');
        const sid = String(d.sellerId ?? '');
        if (/^\d{4}-\d{2}$/.test(pk) && sid) {
          if (!map[pk]) map[pk] = {};
          map[pk][sid] = Number(d.goalAmount ?? 0);
        }
      }
      onSellerGoals(map);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, 'sellerGoals');
    }
  );
}

export function subscribeUserPayouts(
  uid: string,
  onPayouts: (payouts: CommissionPayoutsMap) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'payouts'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: CommissionPayoutsMap = {};
      for (const docSnap of snapshot.docs) {
        const d = docSnap.data();
        const pk = String(d.periodKey ?? '');
        const sid = String(d.sellerId ?? '');
        if (/^\d{4}-\d{2}$/.test(pk) && sid) {
          map[`${pk}::${sid}`] = {
            paid: Boolean(d.paid),
            paidAt: d.paidAt ? String(d.paidAt) : null,
          };
        }
      }
      onPayouts(map);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, 'payouts');
    }
  );
}

export async function createSellerInFirestore(
  uid: string,
  sellerId: string,
  name: string,
  status: SellerStatus
): Promise<void> {
  const safeId = sanitizeId(sellerId, 'sel');
  const path = `sellers/${safeId}`;
  try {
    await setDoc(doc(db, 'sellers', safeId), {
      ownerId: uid,
      name: name.trim().slice(0, 100),
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSellerInFirestore(
  sellerId: string,
  name: string,
  status: SellerStatus,
  saleIdsToRename: string[]
): Promise<void> {
  const path = `sellers/${sellerId}`;
  const trimmedName = name.trim().slice(0, 100);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sellers', sellerId), {
      name: trimmedName,
      status,
      updatedAt: serverTimestamp(),
    });
    for (const saleId of saleIdsToRename) {
      batch.update(doc(db, 'sales', saleId), {
        sellerName: trimmedName,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSellerInFirestore(sellerId: string): Promise<void> {
  const path = `sellers/${sellerId}`;
  try {
    await deleteDoc(doc(db, 'sellers', sellerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildSaleDocumentPayload(uid: string, payload: SaleSubmitPayload) {
  return {
    ownerId: uid,
    date: payload.date.slice(0, 10),
    productName: payload.productName.trim().slice(0, 120),
    quantity: Math.max(1, Math.min(100000, Math.floor(payload.quantity))),
    unitPrice: payload.unitPrice,
    grossTotal: payload.grossTotal,
    discountMode: payload.discountMode,
    discountInput: payload.discountInput,
    discountAmount: payload.discountAmount,
    finalTotal: payload.finalTotal,
    paymentMethod: payload.paymentMethod,
    sellerId: sanitizeId(payload.sellerId, 'sel'),
    sellerName: payload.sellerName.trim().slice(0, 100),
    commissionRate: 0.05,
    commissionAmount: payload.commissionAmount,
    notes: (payload.notes ?? '').trim().slice(0, 120),
  };
}

export async function createSaleInFirestore(
  uid: string,
  saleId: string,
  payload: SaleSubmitPayload
): Promise<void> {
  const safeId = sanitizeId(saleId, 'sale');
  const path = `sales/${safeId}`;
  try {
    await setDoc(doc(db, 'sales', safeId), {
      ...buildSaleDocumentPayload(uid, payload),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSaleInFirestore(
  uid: string,
  saleId: string,
  payload: SaleSubmitPayload
): Promise<void> {
  const path = `sales/${saleId}`;
  const docData = buildSaleDocumentPayload(uid, payload);
  try {
    await updateDoc(doc(db, 'sales', saleId), {
      date: docData.date,
      productName: docData.productName,
      quantity: docData.quantity,
      unitPrice: docData.unitPrice,
      grossTotal: docData.grossTotal,
      discountMode: docData.discountMode,
      discountInput: docData.discountInput,
      discountAmount: docData.discountAmount,
      finalTotal: docData.finalTotal,
      paymentMethod: docData.paymentMethod,
      sellerId: docData.sellerId,
      sellerName: docData.sellerName,
      commissionAmount: docData.commissionAmount,
      notes: docData.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSaleInFirestore(saleId: string): Promise<void> {
  const path = `sales/${saleId}`;
  try {
    await deleteDoc(doc(db, 'sales', saleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMonthlyGoalsInFirestore(
  uid: string,
  periodKey: string,
  storeGoal: number,
  sellerGoals: Record<string, number>,
  previousSellerIds: string[]
): Promise<void> {
  const slug = sanitizePeriodDocSlug(periodKey);
  const goalDocId = `${uid}_${slug}`;
  const path = `goals/${goalDocId}`;

  try {
    const goalRef = doc(db, 'goals', goalDocId);
    const existingGoalSnap = await getDoc(goalRef);

    const batch = writeBatch(db);
    if (existingGoalSnap.exists()) {
      batch.update(goalRef, {
        storeGoal: Math.max(0, storeGoal),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(goalRef, {
        ownerId: uid,
        periodKey,
        storeGoal: Math.max(0, storeGoal),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const allSellerIds = new Set<string>([
      ...previousSellerIds,
      ...Object.keys(sellerGoals),
    ]);

    for (const sellerId of allSellerIds) {
      const safeSellerId = sanitizeId(sellerId, 'sel');
      const sgId = `${uid}_${slug}_${safeSellerId}`;
      const sgRef = doc(db, 'sellerGoals', sgId);
      const amount = sellerGoals[sellerId] ?? 0;

      if (amount > 0) {
        const existingSg = await getDoc(sgRef);
        if (existingSg.exists()) {
          batch.update(sgRef, {
            goalAmount: amount,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(sgRef, {
            ownerId: uid,
            periodKey,
            sellerId: safeSellerId,
            goalAmount: amount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (previousSellerIds.includes(sellerId)) {
        batch.delete(sgRef);
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function togglePayoutInFirestore(
  uid: string,
  periodKey: string,
  sellerId: string,
  paid: boolean,
  paidAt: string | null
): Promise<void> {
  const slug = sanitizePeriodDocSlug(periodKey);
  const safeSellerId = sanitizeId(sellerId, 'sel');
  const payoutDocId = `${uid}_${slug}_${safeSellerId}`;
  const path = `payouts/${payoutDocId}`;
  const ref = doc(db, 'payouts', payoutDocId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        paid,
        paidAt: paid && paidAt ? paidAt.slice(0, 10) : '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        periodKey,
        sellerId: safeSellerId,
        paid,
        paidAt: paid && paidAt ? paidAt.slice(0, 10) : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function migrateDataToFirestore(
  uid: string,
  data: InitialStoreData
): Promise<void> {
  // Ensure every referenced sellerId exists in sellers to satisfy referential integrity rules
  const sellerMap = new Map<string, Seller>();
  for (const s of data.sellers) {
    const safeId = sanitizeId(s.id, 'sel');
    sellerMap.set(safeId, { ...s, id: safeId });
  }
  for (const sale of data.sales) {
    const safeSellerId = sanitizeId(sale.sellerId, 'sel');
    if (!sellerMap.has(safeSellerId)) {
      sellerMap.set(safeSellerId, {
        id: safeSellerId,
        name: sale.sellerName || 'Vendedor Histórico',
        status: 'inativo',
        createdAt: sale.createdAt || new Date().toISOString(),
      });
    }
  }

  const operations: Array<() => Promise<void>> = [];

  // Phase 1: Write all sellers first so exists() checks on sales/sellerGoals/payouts pass
  const sellerList = Array.from(sellerMap.values());
  for (let i = 0; i < sellerList.length; i += 400) {
    const chunk = sellerList.slice(i, i + 400);
    operations.push(async () => {
      const batch = writeBatch(db);
      for (const s of chunk) {
        batch.set(doc(db, 'sellers', s.id), {
          ownerId: uid,
          name: s.name.trim().slice(0, 100) || 'Vendedor',
          status: s.status === 'inativo' ? 'inativo' : 'ativo',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    });
  }

  for (const op of operations) {
    try {
      await op();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sellers');
    }
  }

  // Phase 2: Write sales, goals, sellerGoals, and payouts
  const secondaryOps: Array<{
    path: string;
    run: (batch: ReturnType<typeof writeBatch>) => void;
  }> = [];

  for (const sale of data.sales) {
    const safeSaleId = sanitizeId(sale.id, 'sale');
    const safeSellerId = sanitizeId(sale.sellerId, 'sel');
    secondaryOps.push({
      path: `sales/${safeSaleId}`,
      run: (batch) => {
        batch.set(doc(db, 'sales', safeSaleId), {
          ownerId: uid,
          date: sale.date.slice(0, 10),
          productName: sale.productName.trim().slice(0, 120) || 'Produto',
          quantity: Math.max(1, Math.floor(sale.quantity || 1)),
          unitPrice: Math.max(0.01, sale.unitPrice || 0.01),
          grossTotal: Math.max(0.01, sale.grossTotal || 0.01),
          discountMode: sale.discountMode === 'percent' ? 'percent' : 'currency',
          discountInput: Math.max(0, sale.discountInput || 0),
          discountAmount: Math.max(0, Math.min(sale.grossTotal || 0, sale.discountAmount || 0)),
          finalTotal: Math.max(0, sale.finalTotal || 0),
          paymentMethod: sale.paymentMethod,
          sellerId: safeSellerId,
          sellerName: (sale.sellerName || sellerMap.get(safeSellerId)?.name || 'Vendedor').slice(0, 100),
          commissionRate: 0.05,
          commissionAmount: Math.max(0, sale.commissionAmount || 0),
          notes: (sale.notes ?? '').trim().slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      },
    });
  }

  const goalsMap: MonthlyGoalsMap = data.goals ?? {};
  for (const [periodKey, cfg] of Object.entries(goalsMap)) {
    if (!/^\d{4}-\d{2}$/.test(periodKey)) continue;
    const slug = sanitizePeriodDocSlug(periodKey);
    const goalDocId = `${uid}_${slug}`;
    secondaryOps.push({
      path: `goals/${goalDocId}`,
      run: (batch) => {
        batch.set(doc(db, 'goals', goalDocId), {
          ownerId: uid,
          periodKey,
          storeGoal: Math.max(0, cfg.storeGoal || 0),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      },
    });

    for (const [sellerId, amount] of Object.entries(cfg.sellerGoals ?? {})) {
      const safeSellerId = sanitizeId(sellerId, 'sel');
      if (!sellerMap.has(safeSellerId) || amount <= 0) continue;
      const sgId = `${uid}_${slug}_${safeSellerId}`;
      secondaryOps.push({
        path: `sellerGoals/${sgId}`,
        run: (batch) => {
          batch.set(doc(db, 'sellerGoals', sgId), {
            ownerId: uid,
            periodKey,
            sellerId: safeSellerId,
            goalAmount: amount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        },
      });
    }
  }

  for (const [compositeKey, payout] of Object.entries(data.payouts ?? {})) {
    const [periodKey, sellerId] = compositeKey.split('::');
    if (!periodKey || !sellerId || !/^\d{4}-\d{2}$/.test(periodKey)) continue;
    const safeSellerId = sanitizeId(sellerId, 'sel');
    if (!sellerMap.has(safeSellerId)) continue;
    const slug = sanitizePeriodDocSlug(periodKey);
    const payoutDocId = `${uid}_${slug}_${safeSellerId}`;
    secondaryOps.push({
      path: `payouts/${payoutDocId}`,
      run: (batch) => {
        batch.set(doc(db, 'payouts', payoutDocId), {
          ownerId: uid,
          periodKey,
          sellerId: safeSellerId,
          paid: Boolean(payout.paid),
          paidAt: payout.paid && payout.paidAt ? payout.paidAt.slice(0, 10) : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      },
    });
  }

  for (let i = 0; i < secondaryOps.length; i += 400) {
    const chunk = secondaryOps.slice(i, i + 400);
    try {
      const batch = writeBatch(db);
      for (const item of chunk) {
        item.run(batch);
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path ?? 'sales');
    }
  }
}
