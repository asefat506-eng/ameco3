import {
  isPostgresAvailable,
  initializePostgresTables,
  pgGetAllUsers,
  pgUpsertUser,
  pgUpdateUserStatus,
  pgDeleteUser,
  pgGetAllReports,
  pgUpsertReport,
  pgDeleteReport,
  pgGetAllMessages,
  pgCreateMessage,
  pgGetAllAuditLogs,
  pgCreateAuditLog,
  pgGetAllNotifications,
  pgCreateNotification,
  pgMarkNotificationAsRead,
  pgMarkAllNotificationsAsRead,
  pgDeleteNotification,
  pgGetAllDepartments,
  pgCreateDepartment,
  pgDeleteDepartment,
  pgGetAllTrendingNews,
  pgCreateTrendingNews,
  pgGetAllChannels,
  pgUpsertChannel,
  pgDeleteChannel,
  pgGetAllReportMedia,
  pgUpsertReportMedia,
  pgDeleteReportMedia,
} from './postgres.ts';
import {
  INITIAL_USERS,
  INITIAL_REPORTS,
  INITIAL_MESSAGES,
  INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_DEPARTMENTS,
  INITIAL_TRENDING_NEWS,
  INITIAL_CHANNELS,
  INITIAL_REPORT_MEDIA,
} from '../data/initialData.ts';
import {
  UserProfile,
  ReportItem,
  Message,
  AuditLogEntry,
  NotificationItem,
  Department,
  TrendingNewsItem,
  InstitutionSocialChannel,
  ReportMedia,
  ChannelVerificationStatus,
  MediaVerificationStatus,
} from '../types.ts';
import { hashPassword, isBcryptHash } from '../utils/authSecurity.ts';

// In-memory runtime cache for instantaneous response and offline fallback
let memoryUsers: UserProfile[] = JSON.parse(JSON.stringify(INITIAL_USERS));
let memoryReports: ReportItem[] = JSON.parse(JSON.stringify(INITIAL_REPORTS));
let memoryMessages: Message[] = JSON.parse(JSON.stringify(INITIAL_MESSAGES));
let memoryAuditLogs: AuditLogEntry[] = JSON.parse(JSON.stringify(INITIAL_AUDIT_LOGS));
let memoryNotifications: NotificationItem[] = JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS));
let memoryDepartments: Department[] = JSON.parse(JSON.stringify(INITIAL_DEPARTMENTS));
let memoryTrendingNews: TrendingNewsItem[] = JSON.parse(JSON.stringify(INITIAL_TRENDING_NEWS));
let memoryChannels: InstitutionSocialChannel[] = JSON.parse(JSON.stringify(INITIAL_CHANNELS));
let memoryReportMedia: ReportMedia[] = JSON.parse(JSON.stringify(INITIAL_REPORT_MEDIA));

let isDatabaseInitialized = false;

/**
 * Determine default password for initial seed personas and ensure it is hashed
 */
async function getHashedDefaultPasswordForUser(user: Partial<UserProfile>): Promise<string> {
  if (user.password && isBcryptHash(user.password)) {
    return user.password;
  }
  let plain = user.password;
  if (!plain) {
    if (user.role === 'Administrator') {
      plain = 'Admin@2026';
    } else if (user.role === 'ResponsiblePerson') {
      plain = 'Investigator@2026';
    } else if (user.role === 'Publisher') {
      plain = 'Ameco@2026';
    } else if (user.role === 'Institution') {
      plain = 'Aphi@2026';
    } else if (user.role === 'Citizen') {
      plain = user.id === 'CZN-2026-00125' ? 'Abebe@123' : 'Citizen@123';
    } else {
      plain = 'password123';
    }
  }
  return await hashPassword(plain);
}

/**
 * Seed PostgreSQL with initial datasets if tables are empty and pre-hash in-memory user passwords
 */
export async function seedDatabaseIfEmpty(): Promise<void> {
  if (isDatabaseInitialized) return;
  isDatabaseInitialized = true;

  // 1. Check and Seed PostgreSQL
  if (isPostgresAvailable()) {
    try {
      await initializePostgresTables();
      const existingPgUsers = await pgGetAllUsers();
      if (!existingPgUsers || existingPgUsers.length === 0) {
        console.log('[PostgreSQL] Seeding initial datasets into PostgreSQL...');
        for (const u of INITIAL_USERS) {
          const hashedPassword = await getHashedDefaultPasswordForUser(u);
          await pgUpsertUser({
            ...u,
            userId: u.userId || u.id,
            password: hashedPassword,
            createdAt: u.createdAt || new Date().toISOString(),
            updatedAt: u.updatedAt || new Date().toISOString(),
          });
        }
        for (const d of INITIAL_DEPARTMENTS) {
          await pgCreateDepartment(d);
        }
        for (const n of INITIAL_TRENDING_NEWS) {
          await pgCreateTrendingNews(n);
        }
        for (const c of INITIAL_CHANNELS) {
          await pgUpsertChannel(c);
        }
        for (const m of INITIAL_REPORT_MEDIA) {
          await pgUpsertReportMedia(m);
        }
        console.log('[PostgreSQL] Successfully seeded PostgreSQL database!');
      } else {
        let addedCount = 0;
        for (const u of INITIAL_USERS) {
          const exists = existingPgUsers.some(
            (eu) => eu.id === u.id || (eu.email && u.email && eu.email.toLowerCase() === u.email.toLowerCase())
          );
          if (!exists) {
            const hashedPassword = await getHashedDefaultPasswordForUser(u);
            await pgUpsertUser({
              ...u,
              userId: u.userId || u.id,
              password: hashedPassword,
              createdAt: u.createdAt || new Date().toISOString(),
              updatedAt: u.updatedAt || new Date().toISOString(),
            });
            addedCount++;
          }
        }
        if (addedCount > 0) {
          console.log(`[PostgreSQL] Synced ${addedCount} missing initial account(s) (including partner institutions).`);
        }
        console.log(`[PostgreSQL] Database active with ${existingPgUsers.length + addedCount} users.`);
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Seeding notice:', pgErr.message);
    }
  } else {
    console.log('ℹ️ [DB] PostgreSQL is not configured. Running with active in-memory store.');
  }

  // Pre-hash in-memory fallback users
  for (const u of memoryUsers) {
    if (u.password && !isBcryptHash(u.password)) {
      u.password = await hashPassword(u.password);
    } else if (!u.password) {
      u.password = await getHashedDefaultPasswordForUser(u);
    }
  }
}

// ============================
// USERS QUERIES
// ============================
export async function getAllUsers(): Promise<UserProfile[]> {
  if (isPostgresAvailable()) {
    try {
      const pgUsers = await pgGetAllUsers();
      if (pgUsers && pgUsers.length > 0) {
        memoryUsers = pgUsers;
        return pgUsers;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllUsers fallback:', pgErr.message);
    }
  }

  return [...memoryUsers];
}

export async function upsertUser(user: UserProfile): Promise<UserProfile> {
  const nowStr = new Date().toISOString();
  
  // Look up existing user to preserve existing hashed password if not provided
  const existingIdx = memoryUsers.findIndex(
    (u) => u.id === user.id || (u.email && u.email.toLowerCase() === (user.email || '').toLowerCase())
  );
  const existingUser = existingIdx >= 0 ? memoryUsers[existingIdx] : undefined;

  let resolvedPassword = user.password;
  if (resolvedPassword && resolvedPassword.trim()) {
    if (!isBcryptHash(resolvedPassword)) {
      resolvedPassword = await hashPassword(resolvedPassword);
    }
  } else if (existingUser?.password) {
    resolvedPassword = existingUser.password;
  }

  const normalizedUser: UserProfile = {
    ...user,
    userId: user.userId || user.id,
    city: user.city || user.cityTown,
    cityTown: user.cityTown || user.city,
    password: resolvedPassword,
    updatedAt: user.updatedAt || nowStr,
    createdAt: user.createdAt || existingUser?.createdAt || nowStr,
  };

  // Sync Memory
  if (existingIdx >= 0) {
    memoryUsers[existingIdx] = { ...memoryUsers[existingIdx], ...normalizedUser };
  } else {
    memoryUsers.unshift(normalizedUser);
  }

  // Persist to PostgreSQL if available
  if (isPostgresAvailable()) {
    try {
      await pgUpsertUser(normalizedUser);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not persist user to PostgreSQL:', pgErr.message);
    }
  }

  return normalizedUser;
}

export async function updateUserStatus(
  userId: string,
  status: 'active' | 'suspended' | 'pending' | 'banned'
): Promise<void> {
  const user = memoryUsers.find((u) => u.id === userId);
  if (user) {
    user.status = status;
    user.updatedAt = new Date().toISOString();
  }

  if (isPostgresAvailable()) {
    try {
      await pgUpdateUserStatus(userId, status);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not update user status in PostgreSQL:', pgErr.message);
    }
  }

}

export async function deleteUser(userId: string): Promise<void> {
  memoryUsers = memoryUsers.filter((u) => u.id !== userId);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteUser(userId);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete user from PostgreSQL:', pgErr.message);
    }
  }
}

// ============================
// REPORTS QUERIES
// ============================
export async function getAllReports(): Promise<ReportItem[]> {
  if (isPostgresAvailable()) {
    try {
      const pgReports = await pgGetAllReports();
      if (pgReports && pgReports.length > 0) {
        memoryReports = pgReports;
        return pgReports.sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllReports fallback:', pgErr.message);
    }
  }

  return [...memoryReports].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function upsertReport(report: ReportItem): Promise<ReportItem> {
  const nowStr = new Date().toISOString();
  const normalized: ReportItem = {
    ...report,
    type: report.type || 'tipoff',
    trackingCode: report.trackingCode || report.id,
    createdAt: report.createdAt || nowStr,
    updatedAt: nowStr,
    evidence: report.evidence || [],
    publicStatusUpdates: report.publicStatusUpdates || [],
  };

  // Sync Memory
  const existingIdx = memoryReports.findIndex((r) => r.id === normalized.id);
  if (existingIdx >= 0) {
    memoryReports[existingIdx] = { ...memoryReports[existingIdx], ...normalized };
  } else {
    memoryReports.unshift(normalized);
  }

  // Persist to PostgreSQL if available
  if (isPostgresAvailable()) {
    try {
      await pgUpsertReport(normalized);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not upsert report to PostgreSQL:', pgErr.message);
    }
  }

  return normalized;
}

export async function deleteReport(reportId: string): Promise<void> {
  memoryReports = memoryReports.filter((r) => r.id !== reportId);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteReport(reportId);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete report from PostgreSQL:', pgErr.message);
    }
  }
}

// ============================
// MESSAGES QUERIES
// ============================
export async function getAllMessages(): Promise<Message[]> {
  if (isPostgresAvailable()) {
    try {
      const pgMsgs = await pgGetAllMessages();
      if (pgMsgs && pgMsgs.length > 0) {
        memoryMessages = pgMsgs;
        return pgMsgs;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllMessages fallback:', pgErr.message);
    }
  }

  return [...memoryMessages];
}

export async function createMessage(msg: Message): Promise<Message> {
  memoryMessages.push(msg);

  if (isPostgresAvailable()) {
    try {
      await pgCreateMessage(msg);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not save message to PostgreSQL:', pgErr.message);
    }
  }

  return msg;
}

// ============================
// AUDIT LOGS QUERIES
// ============================
export async function getAllAuditLogs(): Promise<AuditLogEntry[]> {
  if (isPostgresAvailable()) {
    try {
      const pgLogs = await pgGetAllAuditLogs();
      if (pgLogs && pgLogs.length > 0) {
        memoryAuditLogs = pgLogs;
        return pgLogs;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllAuditLogs fallback:', pgErr.message);
    }
  }

  return [...memoryAuditLogs];
}

export async function createAuditLog(log: AuditLogEntry): Promise<AuditLogEntry> {
  memoryAuditLogs.unshift(log);

  if (isPostgresAvailable()) {
    try {
      await pgCreateAuditLog(log);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not save audit log to PostgreSQL:', pgErr.message);
    }
  }

  return log;
}

// ============================
// NOTIFICATIONS QUERIES
// ============================
export async function getAllNotifications(): Promise<NotificationItem[]> {
  if (isPostgresAvailable()) {
    try {
      const pgNotifs = await pgGetAllNotifications();
      if (pgNotifs && pgNotifs.length > 0) {
        memoryNotifications = pgNotifs;
        return pgNotifs;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllNotifications fallback:', pgErr.message);
    }
  }

  return [...memoryNotifications];
}

export async function createNotification(notif: NotificationItem): Promise<NotificationItem> {
  memoryNotifications.unshift(notif);

  if (isPostgresAvailable()) {
    try {
      await pgCreateNotification(notif);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not save notification to PostgreSQL:', pgErr.message);
    }
  }

  return notif;
}

export async function markNotificationAsRead(id: string): Promise<void> {
  const notif = memoryNotifications.find((n) => n.id === id);
  if (notif) notif.read = true;

  if (isPostgresAvailable()) {
    try {
      await pgMarkNotificationAsRead(id);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not mark notification as read in PostgreSQL:', pgErr.message);
    }
  }
}

export async function markAllNotificationsAsRead(userId: string): Promise<void> {
  memoryNotifications.forEach((n) => {
    if (n.userId === userId) n.read = true;
  });

  if (isPostgresAvailable()) {
    try {
      await pgMarkAllNotificationsAsRead(userId);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not mark all notifications as read in PostgreSQL:', pgErr.message);
    }
  }
}

export async function deleteNotificationById(id: string): Promise<void> {
  memoryNotifications = memoryNotifications.filter((n) => n.id !== id);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteNotification(id);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete notification in PostgreSQL:', pgErr.message);
    }
  }
}

// ============================
// DEPARTMENTS QUERIES
// ============================
export async function getAllDepartments(): Promise<Department[]> {
  if (isPostgresAvailable()) {
    try {
      const pgDepts = await pgGetAllDepartments();
      if (pgDepts && pgDepts.length > 0) {
        memoryDepartments = pgDepts;
        return pgDepts;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllDepartments fallback:', pgErr.message);
    }
  }

  return [...memoryDepartments];
}

export async function createDepartment(dept: Department): Promise<Department> {
  const existingIdx = memoryDepartments.findIndex((d) => d.id === dept.id);
  if (existingIdx >= 0) {
    memoryDepartments[existingIdx] = { ...memoryDepartments[existingIdx], ...dept };
  } else {
    memoryDepartments.push(dept);
  }

  if (isPostgresAvailable()) {
    try {
      await pgCreateDepartment(dept);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not save department to PostgreSQL:', pgErr.message);
    }
  }

  return dept;
}

export async function deleteDepartment(deptId: string): Promise<void> {
  memoryDepartments = memoryDepartments.filter((d) => d.id !== deptId);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteDepartment(deptId);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete department from PostgreSQL:', pgErr.message);
    }
  }
}

// ============================
// TRENDING NEWS QUERIES
// ============================
export async function getAllTrendingNews(): Promise<TrendingNewsItem[]> {
  if (isPostgresAvailable()) {
    try {
      const pgNews = await pgGetAllTrendingNews();
      if (pgNews && pgNews.length > 0) {
        memoryTrendingNews = pgNews;
        return pgNews.sort(
          (a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
        );
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllTrendingNews fallback:', pgErr.message);
    }
  }

  return [...memoryTrendingNews].sort(
    (a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
  );
}

export async function createTrendingNews(item: TrendingNewsItem): Promise<TrendingNewsItem> {
  memoryTrendingNews.unshift(item);

  if (isPostgresAvailable()) {
    try {
      await pgCreateTrendingNews(item);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not save trending news to PostgreSQL:', pgErr.message);
    }
  }

  return item;
}

// ============================
// INSTITUTION SOCIAL CHANNELS QUERIES
// ============================
export async function getAllChannels(): Promise<InstitutionSocialChannel[]> {
  if (isPostgresAvailable()) {
    try {
      const pgChans = await pgGetAllChannels();
      if (pgChans && pgChans.length > 0) {
        memoryChannels = pgChans;
        return pgChans;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllChannels fallback:', pgErr.message);
    }
  }

  return [...memoryChannels];
}

export async function getChannelsByInstitution(institutionId: string): Promise<InstitutionSocialChannel[]> {
  const all = await getAllChannels();
  return all.filter((ch) => ch.institutionId === institutionId);
}

export async function upsertChannel(channel: InstitutionSocialChannel): Promise<InstitutionSocialChannel> {
  const index = memoryChannels.findIndex((c) => c.id === channel.id);
  const updatedChannel = {
    ...channel,
    updatedAt: new Date().toISOString(),
  };

  if (index >= 0) {
    memoryChannels[index] = { ...memoryChannels[index], ...updatedChannel };
  } else {
    memoryChannels.push(updatedChannel);
  }

  if (isPostgresAvailable()) {
    try {
      await pgUpsertChannel(updatedChannel);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not upsert channel to PostgreSQL:', pgErr.message);
    }
  }

  return updatedChannel;
}

export async function updateChannelStatus(
  id: string,
  status: ChannelVerificationStatus,
  verifiedBy?: string,
  reason?: string
): Promise<InstitutionSocialChannel | null> {
  const index = memoryChannels.findIndex((c) => c.id === id);
  const now = new Date().toISOString();
  let updatedChannel: InstitutionSocialChannel | null = null;

  if (index >= 0) {
    memoryChannels[index].verificationStatus = status;
    memoryChannels[index].updatedAt = now;
    if (status === 'Verified') {
      memoryChannels[index].verifiedBy = verifiedBy || 'Administrator';
      memoryChannels[index].verifiedAt = now.split('T')[0];
      memoryChannels[index].rejectionReason = undefined;
    } else if (status === 'Rejected') {
      memoryChannels[index].rejectionReason = reason;
    }
    updatedChannel = memoryChannels[index];
  }

  if (updatedChannel && isPostgresAvailable()) {
    try {
      await pgUpsertChannel(updatedChannel);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not update channel in PostgreSQL:', pgErr.message);
    }
  }

  return updatedChannel;
}

export async function deleteChannel(id: string): Promise<boolean> {
  memoryChannels = memoryChannels.filter((c) => c.id !== id);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteChannel(id);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete channel in PostgreSQL:', pgErr.message);
    }
  }

  return true;
}

// ============================
// REPORT MEDIA QUERIES
// ============================
export async function getAllReportMedia(): Promise<ReportMedia[]> {
  if (isPostgresAvailable()) {
    try {
      const pgMedia = await pgGetAllReportMedia();
      if (pgMedia && pgMedia.length > 0) {
        memoryReportMedia = pgMedia;
        return pgMedia;
      }
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] pgGetAllReportMedia fallback:', pgErr.message);
    }
  }

  return [...memoryReportMedia];
}

export async function getMediaByReport(reportId: string): Promise<ReportMedia[]> {
  const all = await getAllReportMedia();
  return all.filter((m) => m.reportId === reportId);
}

export async function upsertReportMedia(media: ReportMedia): Promise<ReportMedia> {
  const index = memoryReportMedia.findIndex((m) => m.id === media.id);
  const now = new Date().toISOString();
  const normalizedMedia = {
    ...media,
    updatedAt: now,
  };

  if (index >= 0) {
    memoryReportMedia[index] = { ...memoryReportMedia[index], ...normalizedMedia };
  } else {
    memoryReportMedia.unshift(normalizedMedia);
  }

  // Also sync with memoryTrendingNews if attached
  const newsIndex = memoryTrendingNews.findIndex((n) => n.id === media.reportId);
  if (newsIndex >= 0) {
    const existing = memoryTrendingNews[newsIndex].media || [];
    const mIdx = existing.findIndex((m) => m.id === media.id);
    if (mIdx >= 0) {
      existing[mIdx] = normalizedMedia;
    } else {
      existing.push(normalizedMedia);
    }
    memoryTrendingNews[newsIndex].media = existing;
  }

  if (isPostgresAvailable()) {
    try {
      await pgUpsertReportMedia(normalizedMedia);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not upsert report media to PostgreSQL:', pgErr.message);
    }
  }

  return normalizedMedia;
}

export async function updateReportMediaStatus(
  id: string,
  status: MediaVerificationStatus,
  verifiedBy?: string,
  reason?: string
): Promise<ReportMedia | null> {
  const index = memoryReportMedia.findIndex((m) => m.id === id);
  const now = new Date().toISOString();
  let updatedMedia: ReportMedia | null = null;

  if (index >= 0) {
    memoryReportMedia[index].verificationStatus = status;
    memoryReportMedia[index].updatedAt = now;
    if (status === 'Verified') {
      memoryReportMedia[index].verifiedBy = verifiedBy || 'Administrator';
      memoryReportMedia[index].verifiedAt = now.split('T')[0];
    } else if (status === 'Rejected') {
      memoryReportMedia[index].verificationNote = reason || 'Rejected by Administrator';
    }
    updatedMedia = memoryReportMedia[index];
  }

  if (updatedMedia && isPostgresAvailable()) {
    try {
      await pgUpsertReportMedia(updatedMedia);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not update report media in PostgreSQL:', pgErr.message);
    }
  }

  return updatedMedia;
}

export async function setPrimaryReportMedia(reportId: string, mediaId: string): Promise<boolean> {
  memoryReportMedia = memoryReportMedia.map((m) => {
    if (m.reportId === reportId) {
      return { ...m, isPrimary: m.id === mediaId, updatedAt: new Date().toISOString() };
    }
    return m;
  });

  const primaryItem = memoryReportMedia.find((m) => m.id === mediaId);
  if (primaryItem && isPostgresAvailable()) {
    try {
      await pgUpsertReportMedia(primaryItem);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not set primary media in PostgreSQL:', pgErr.message);
    }
  }

  return true;
}

export async function deleteReportMedia(id: string): Promise<boolean> {
  memoryReportMedia = memoryReportMedia.filter((m) => m.id !== id);

  if (isPostgresAvailable()) {
    try {
      await pgDeleteReportMedia(id);
    } catch (pgErr: any) {
      console.warn('[PostgreSQL] Could not delete report media from PostgreSQL:', pgErr.message);
    }
  }

  return true;
}

/**
 * Diagnostic database status check
 */
export async function getDatabaseDiagnostics(): Promise<{
  type: string;
  connected: boolean;
  uri: string;
  database: string;
  collections: {
    users: number;
    reports: number;
    messages: number;
    notifications: number;
    departments: number;
    channels: number;
  };
}> {
  const users = await getAllUsers();
  const reports = await getAllReports();
  const messages = await getAllMessages();
  const notifs = await getAllNotifications();
  const depts = await getAllDepartments();
  const channels = await getAllChannels();

  if (isPostgresAvailable()) {
    const rawUrl =
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      (process.env.SQL_HOST ? `postgresql://${process.env.SQL_HOST}/${process.env.SQL_DB_NAME || ''}` : '');
    return {
      type: 'PostgreSQL',
      connected: true,
      uri: rawUrl.replace(/\/\/[^:]+:[^@]+@/, '//***:***@'),
      database: process.env.SQL_DB_NAME || 'postgres',
      collections: {
        users: users.length,
        reports: reports.length,
        messages: messages.length,
        notifications: notifs.length,
        departments: depts.length,
        channels: channels.length,
      },
    };
  }

  return {
    type: 'In-Memory Storage (PostgreSQL unconfigured)',
    connected: true,
    uri: 'memory://local',
    database: 'active-memory-cache',
    collections: {
      users: users.length,
      reports: reports.length,
      messages: messages.length,
      notifications: notifs.length,
      departments: depts.length,
      channels: channels.length,
    },
  };
}
