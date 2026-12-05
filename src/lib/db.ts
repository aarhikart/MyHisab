import { Collection, Db, MongoClient, ObjectId } from "mongodb";
import {
  DetectedTransactionSource,
  DetectedTransactionStatus,
  IncomeCategory,
  PaymentMethod,
} from "@/types";

export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  personalHouseholdId: ObjectId;
  activeHouseholdId: ObjectId;
  webhookToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface HouseholdMemberDoc {
  userId: ObjectId;
  role: "owner" | "partner";
  joinedAt: Date;
}

export interface HouseholdDoc {
  _id: ObjectId;
  name: string;
  ownerId: ObjectId;
  defaultMonthlyBudget: number;
  members: HouseholdMemberDoc[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PartnerInvitationDoc {
  _id: ObjectId;
  householdId: ObjectId;
  householdName: string;
  ownerId: ObjectId;
  inviteeId: ObjectId;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDoc {
  _id: ObjectId;
  householdId: ObjectId;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdBy: ObjectId;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpenseDoc {
  _id: ObjectId;
  householdId: ObjectId;
  title: string;
  amount: number;
  categoryId: ObjectId;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  date: Date;
  paymentMethod: PaymentMethod;
  description: string;
  createdBy: ObjectId;
  createdByName: string;
  updatedBy: ObjectId;
  updatedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IncomeDoc {
  _id: ObjectId;
  householdId: ObjectId;
  title: string;
  amount: number;
  incomeType: IncomeCategory;
  date: Date;
  description: string;
  createdBy: ObjectId;
  createdByName: string;
  updatedBy: ObjectId;
  updatedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BudgetDoc {
  _id: ObjectId;
  householdId: ObjectId;
  monthKey: string;
  monthlyLimit: number;
  updatedBy: ObjectId;
  updatedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PasswordResetDoc {
  _id: ObjectId;
  userId: ObjectId;
  email: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  used: boolean;
  createdAt: Date;
}

export interface DetectedTransactionDoc {
  _id: ObjectId;
  userId: ObjectId;
  householdId: ObjectId;
  fingerprint: string;
  amount: number;
  date: Date;
  merchantOrPayee: string;
  paymentMethod: PaymentMethod;
  sourceType: DetectedTransactionSource;
  sourceLabel: string;
  referenceId: string;
  rawText: string;
  suggestedCategoryName: string;
  status: DetectedTransactionStatus;
  linkedExpenseId?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  // eslint-disable-next-line no-var
  var __mongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __mongoIndexesReady: Promise<void> | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }
  return uri;
}

function getDbName(): string {
  return process.env.MONGODB_DB || "myhisab";
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!global.__mongoClientPromise) {
    const client = new MongoClient(getMongoUri(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    global.__mongoClientPromise = client.connect().catch((err) => {
      global.__mongoClientPromise = undefined;
      throw err;
    });
  }
  return global.__mongoClientPromise;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (!global.__mongoIndexesReady) {
    global.__mongoIndexesReady = (async () => {
      await Promise.all([
        db.collection("users").createIndex({ email: 1 }, { unique: true }),
        db.collection("users").createIndex({ phone: 1 }, { unique: true }),
        db.collection("households").createIndex({ ownerId: 1 }),
        db.collection("households").createIndex({ "members.userId": 1 }),
        db.collection("partnerInvitations").createIndex({ inviteeId: 1, status: 1 }),
        db.collection("partnerInvitations").createIndex({ householdId: 1, status: 1 }),
        db.collection("categories").createIndex({ householdId: 1, name: 1 }, { unique: true }),
        db.collection("expenses").createIndex({ householdId: 1, date: -1 }),
        db.collection("expenses").createIndex({ householdId: 1, categoryId: 1, date: -1 }),
        db.collection("incomes").createIndex({ householdId: 1, date: -1 }),
        db.collection("budgets").createIndex({ householdId: 1, monthKey: 1 }, { unique: true }),
        db.collection("passwordResets").createIndex({ email: 1, used: 1 }),
        db.collection("passwordResets").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("users").createIndex({ webhookToken: 1 }, { unique: true, sparse: true }),
        db.collection("detectedTransactions").createIndex({ userId: 1, fingerprint: 1 }, { unique: true }),
        db.collection("detectedTransactions").createIndex({ userId: 1, status: 1, date: -1 }),
      ]);
    })().catch((err) => {
      global.__mongoIndexesReady = undefined;
      console.error("Failed to ensure MongoDB indexes:", err);
    });
  }
  await global.__mongoIndexesReady;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const db = client.db(getDbName());
  await ensureIndexes(db);
  return db;
}

export async function getCollections() {
  const db = await getDb();
  return {
    db,
    users: db.collection<UserDoc>("users"),
    households: db.collection<HouseholdDoc>("households"),
    partnerInvitations: db.collection<PartnerInvitationDoc>("partnerInvitations"),
    categories: db.collection<CategoryDoc>("categories"),
    expenses: db.collection<ExpenseDoc>("expenses"),
    incomes: db.collection<IncomeDoc>("incomes"),
    budgets: db.collection<BudgetDoc>("budgets"),
    passwordResets: db.collection<PasswordResetDoc>("passwordResets"),
    detectedTransactions: db.collection<DetectedTransactionDoc>("detectedTransactions"),
  };
}

export function toObjectId(id: string): ObjectId | null {
  if (!ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

export type Collections = {
  db: Db;
  users: Collection<UserDoc>;
  households: Collection<HouseholdDoc>;
  partnerInvitations: Collection<PartnerInvitationDoc>;
  categories: Collection<CategoryDoc>;
  expenses: Collection<ExpenseDoc>;
  incomes: Collection<IncomeDoc>;
  budgets: Collection<BudgetDoc>;
  passwordResets: Collection<PasswordResetDoc>;
  detectedTransactions: Collection<DetectedTransactionDoc>;
};
