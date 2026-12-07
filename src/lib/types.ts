export type Role = 'admin' | 'staff' | 'student';
export type MatchStatus = 'Upcoming' | 'Ongoing' | 'Completed';
export interface User { refId: string; username: string; name: string; role: Role }

/** optional FIDE profile (students + staff) */
export interface Fide { fideId?: string; ratingStd?: number; ratingRpd?: number; ratingBlz?: number }

export interface Student extends Fide {
  id: string; name: string; age: number; dob?: string; level: string; batch: string; phone: string; parent: string;
  parentPhone: string; email: string; attendance: number; performance: number; status: string;
  gender: string; joined: string; address: string; photo?: string; username?: string;
}
export interface Staff extends Fide {
  id: string; name: string; email: string; phone: string; batch: string; status: string;
  joined: string; address: string; students: number; photo?: string; username?: string;
}
export interface MatchResult { played: number; wins: number; draws: number; losses: number; points: string; rank: string }
export interface Match {
  id: string; name: string; type: string; venue: string; date: string; startTime: string; endTime: string;
  status: MatchStatus; studentIds: string[]; staffIds: string[]; results?: Record<string, MatchResult>;
}
export interface Series { labels: string[]; values: number[] }
export interface Activity { id: number; text: string; type: 'success' | 'primary' | 'default'; time: string }
export interface AttendanceDay { date: string; present: number; total: number; percent: number }
export interface AdminDashboard {
  students: { total: number; active: number }; staff: { total: number; active: number };
  attendance: AttendanceDay | null; performance: { avg: number; delta: number }; trend: Series; activity: Activity[];
  enquiries: { new: number }; upcomingMatches: number;
  batches: { batch: string; n: number }[]; levels: { level: string; n: number }[];
}
export interface StaffDashboard {
  batch: string; myStudents: number; attendance: AttendanceDay | null; monthRate: number;
  performance: { avg: number; delta: number };
  students: { id: string; name: string; photo?: string; level: string; performance: number }[];
}
export interface AttendanceSummary {
  total: number; present: number; absent: number; percent: number; monthly: Series; recent: { date: string; present: boolean }[];
}
export type SkillKey = 'tactics' | 'openings' | 'endgame' | 'analysis' | 'tournament';
export interface PerformanceDetail {
  current: number; previous: number | null; improvement: number; skills: Record<SkillKey, number>;
  history: { date: string; score: number }[];
  assessments: { id: number; date: string; score: number; level: string }[];
  comments: { id: number; text: string; coach: string; date: string }[];
}
export interface AssessmentInput {
  date?: string; score: number; tactics?: number; openings?: number; endgame?: number; analysis?: number; tournament?: number; comments?: string;
}
export interface DayAttendance {
  date: string; batch: string; marked: boolean; students: { id: string; name: string; photo?: string; present: boolean | null }[];
}
export interface ReportSummary {
  month: string;
  attendance: { avg: number; avgPresentPerDay: number; monthly: Series; perStudent: { id: string; name: string; photo?: string; percent: number }[] };
  performance: { avg: number; delta: number; trend: Series };
  monthly: { totalClasses: number; enrolled: number; avgAttendance: number; avgPerformance: number; assessments: number; topPerformer: string };
}
export interface StudentReport {
  month: string; student: { id: string; name: string; level: string };
  totalClasses: number; present: number; absent: number; percent: number;
  performance: { score: number; previous: number | null; improvement: number; level: string };
  history: { id: number; date: string; score: number; level: string; delta: number | null }[];
}
export interface Batch { name: string; students: number; staff: number }
/** password: readable copy for admins; null when it was set before passwords were stored readable (reset it to see it) */
export interface Account { refId: string; username: string; password: string | null; role: Role; name: string; status: string; createdAt: string }

/* ───────── website / CMS ───────── */
export type Settings = Record<string, string>;
export interface SiteInfo { settings: Settings; stats: { students: number; coaches: number; events: number; podiums: number } }
export interface Program {
  id: number; title: string; level: string; ageGroup: string; description: string; schedule: string; duration: string;
  fee: string; image?: string; sort: number; active: boolean;
}
export interface Post {
  id: number; title: string; slug: string; category: string; excerpt: string; body?: string; cover?: string;
  published: boolean; publishedAt: string;
}
export interface Testimonial { id: number; name: string; role: string; text: string; rating: number; photo?: string; sort: number; active: boolean }
export interface GalleryItem { id: number; title: string; image: string; sort: number; active: boolean }
export interface Faq { id: number; question: string; answer: string; sort: number; active: boolean }
export interface Coach extends Fide { id: string; name: string; batch: string; joined: string; photo?: string }
export interface PublicEvent {
  id: string; name: string; type: string; venue: string; date: string; startTime: string; endTime: string;
  players: number; status: MatchStatus; podium: { name: string; rank: string; points: string }[];
}
export type EnquiryStatus = 'New' | 'Contacted' | 'Enrolled' | 'Closed';
export interface Enquiry {
  id: number; type: 'contact' | 'admission'; name: string; email: string; phone: string; studentName: string;
  studentAge?: number; program: string; message: string; status: EnquiryStatus; notes: string; createdAt: string;
}
