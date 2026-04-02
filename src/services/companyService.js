import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'

const CUSTOMER_COLLECTION = 'customers'
const MANUFACTURER_COLLECTION = 'manufacturers'
const SETTINGS_COLLECTION = 'settings'
const WHATSAPP_LOGS_COLLECTION = 'whatsappLogs'

function getCollectionName(type) {
  return type === 'manufacturer' ? MANUFACTURER_COLLECTION : CUSTOMER_COLLECTION
}

export function subscribeCompanies(type, onData, onError) {
  const q = query(collection(db, getCollectionName(type)), orderBy('companyName'))

  return onSnapshot(
    q,
    (snapshot) => {
      const companies = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      onData(companies)
    },
    onError,
  )
}

export function subscribeCompany(type, id, onData, onError) {
  return onSnapshot(
    doc(db, getCollectionName(type), id),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null)
        return
      }

      onData({ id: snapshot.id, ...snapshot.data() })
    },
    onError,
  )
}

export async function createCompany(type, payload) {
  const now = serverTimestamp()
  return addDoc(collection(db, getCollectionName(type)), {
    ...payload,
    createdAt: now,
    updatedAt: now,
  })
}

export async function updateCompany(type, id, payload) {
  return updateDoc(doc(db, getCollectionName(type), id), {
    ...payload,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteCompany(type, id) {
  return deleteDoc(doc(db, getCollectionName(type), id))
}

export function subscribeSettings(onData, onError) {
  return onSnapshot(
    doc(db, SETTINGS_COLLECTION, 'owner'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          ownerName: 'Zohair',
          ownerEmail: '',
          ownerGstin: '',
          ownerPan: '',
          billReminderDays: 22,
          cashReminderDays: 12,
        })
        return
      }

      onData(snapshot.data())
    },
    onError,
  )
}

export async function saveSettings(payload) {
  return setDoc(doc(db, SETTINGS_COLLECTION, 'owner'), {
    ...payload,
    updatedAt: serverTimestamp(),
  })
}

export function subscribeWhatsAppLogs(onData, onError) {
  const q = query(collection(db, WHATSAPP_LOGS_COLLECTION), orderBy('createdAt', 'desc'))

  return onSnapshot(
    q,
    (snapshot) => {
      const logs = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      onData(logs)
    },
    onError,
  )
}

export async function addWhatsAppLog(payload) {
  return addDoc(collection(db, WHATSAPP_LOGS_COLLECTION), {
    ...payload,
    createdAt: serverTimestamp(),
  })
}

export async function deleteWhatsAppLog(logId) {
  return deleteDoc(doc(db, WHATSAPP_LOGS_COLLECTION, logId))
}

export async function deleteAllWhatsAppLogs() {
  const q = query(collection(db, WHATSAPP_LOGS_COLLECTION))
  const snapshot = await getDocs(q)

  if (snapshot.empty) {
    return 0
  }

  const batch = writeBatch(db)
  snapshot.docs.forEach((item) => batch.delete(item.ref))
  await batch.commit()
  return snapshot.docs.length
}
