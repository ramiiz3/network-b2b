import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, Bookmark, Archive, Ban, Flag,
  CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp,
  Compass, Globe2, House, MapPin, Menu, MessageCircle,
  MoreHorizontal, Plus, Search, Send, Settings, ShieldCheck, SlidersHorizontal,
  XCircle,
  Sparkles, Users, Video, X, Megaphone, Heart, Share2, Eye,
  Building2, UserPlus, Target, Image as ImageIcon,
  Link as LinkIcon, Smile, Paperclip, CalendarPlus, MapPinned, CheckCircle2,
  Moon, Sun, Palette, UserRound, Pencil, UserCheck, UserX, Clock3, LocateFixed,
  Radio, Filter, Camera, Download, BadgeCheck, BriefcaseBusiness, GraduationCap, Languages, Link2, Trash2, ExternalLink, ClipboardCheck, AlertTriangle, MailCheck, Mic, Store, Handshake, BarChart3, ListChecks, Newspaper, Hash, TrendingUp, BookOpen, PenLine, CreditCard, Pause, Play, Layers, Database, Upload, HardDrive, RefreshCw,
} from 'lucide-react';
import {
  currentUser, people, initialPosts, events, conversations, initialCampaigns,
  type Person, type Post, type EventItem,
} from './data/mockData';
import { localDataGateway } from './services/dataGateway';
import { networkApi } from './services/networkApi';
import { localRealtime } from './services/realtime';
import { ACCOUNT_SCOPED_KEYS, readAccountJSON, initialiseAccountWorkspace, removeAccountWorkspace, getWorkspaceDiagnostics } from './services/workspaceStore';
import { SharedNetworkWorkspace } from './components/SharedNetworkWorkspace';
import { B2BOpportunitiesWorkspace } from './components/B2BOpportunitiesWorkspace';
import { hasSharedNetworkSession, clearSharedNetworkSession, sharedBusinessRequest, searchSharedDirectory, authenticateNetworkAccount, signOutNetworkAccount, updateSharedNetworkProfile, loadSharedConnectionSnapshot, sendSharedConnectionRequest, respondToSharedConnectionRequest, withdrawSharedConnectionRequest, removeSharedConnection, type SharedBusinessProfile, type SharedDirectorySearch, type SharedDirectoryPerson, type SharedConnectionRequest } from './services/businessApi';

type PageKey = 'home' | 'content' | 'network' | 'shared' | 'opportunities' | 'discover' | 'nearby' | 'events' | 'organizer' | 'messages' | 'activity' | 'companies' | 'promote' | 'profile' | 'saved' | 'settings' | 'admin';
type ModalKind = 'compose' | 'promote' | 'connect' | 'global-account' | 'profile' | 'verification' | 'help' | 'comments' | 'event-create' | 'event-details' | 'new-message' | 'person' | 'company-create' | 'company-edit' | 'company-team' | 'company-verification' | 'event-edit' | 'event-ticket' | 'organizer-record' | 'organizer-profile' | null;
type CommentItem = { id: string; author: string; initials: string; tone: string; text: string; time: string };
type EventFormData = { title: string; category: string; description: string; startDate: string; endDate: string; startTime: string; endTime: string; location: string; format: EventItem['format']; host: string; audience: NonNullable<EventItem['audience']>; eventUrl: string; registrationUrl: string; capacity: string; priceType: 'Free' | 'Paid'; ticketPrice: string };
type PostAudience = 'Public' | 'Connections' | 'Only me';
type ChatAttachment = { name: string; type: string; dataUrl: string; size: number };
type ChatMessage = { id: string; text: string; sender: 'me' | 'them'; createdAt: number; status: 'sent' | 'delivered' | 'read'; attachment?: ChatAttachment };
type MessageRequest = { id: string; personId: string; text: string; receivedAt: number };
type MessageTab = 'all' | 'requests' | 'archived';
type ActivityCategory = 'Connections' | 'Messages' | 'Events' | 'Companies' | 'Content' | 'Advertising' | 'Account';
type ActivityFilter = 'All' | 'Unread' | ActivityCategory;
type ActivityItem = { id: string; category: ActivityCategory; title: string; description: string; createdAt: string; read: boolean; targetPage: PageKey; source: 'sample' | 'local'; actor?: string };

type OrganizerTab = 'overview' | 'events' | 'attendees' | 'speakers' | 'exhibitors' | 'sponsors' | 'community' | 'analytics';
type OrganizerEventStatus = 'Published' | 'Draft' | 'Cancelled' | 'Completed';
type OrganizerEventMeta = { eventId: string; status: OrganizerEventStatus; organizerName: string; updatedAt: string };
type OrganizerAttendeeStatus = 'Registered' | 'Checked in' | 'Waitlisted' | 'Cancelled';
type OrganizerAttendee = { id: string; eventId: string; name: string; email: string; company: string; role: string; ticket: string; status: OrganizerAttendeeStatus; joinedAt: string; source: 'member' | 'demo'; paymentStatus?: string; totalAmount?: number; currency?: string; quantity?: number; confirmationCode?: string };
type EventTicketTier = { id: string; name: string; price: number; currency: string; quantityLimit?: number };
type EventTicketTierDraft = { id: string; name: string; price: string; currency: string; quantityLimit: string };
type EventRegistration = { id: string; eventId: string; attendeeAccountId: string; name: string; email: string; company: string; role: string; ticketTierId: string; ticketType: string; quantity: number; unitPrice: number; currency: string; totalAmount: number; paymentStatus: string; status: OrganizerAttendeeStatus; confirmationCode: string; registeredAt: string; checkedInAt?: string };
type SharedEventRecord = EventItem & { ownerAccountId?: string; status?: OrganizerEventStatus; organizerName?: string; viewerIsOwner?: boolean; ticketTiers?: EventTicketTier[] };
type B2BSearchItem = { id: string; kind: string; title: string; description: string; category: string; company: string; location: string; targetMarket: string; ownerName: string; currency: string; budgetMin?: number; budgetMax?: number; amountSeeking?: number; quantity?: number; unit?: string; status: string; deadline: string; responses: unknown[] };
type OrganizerSpeaker = { id: string; eventId: string; name: string; title: string; organisation: string; session: string; email: string; status: 'Invited' | 'Confirmed' | 'Declined' };
type OrganizerExhibitor = { id: string; eventId: string; company: string; category: string; contact: string; email: string; website: string; booth: string; status: 'Invited' | 'Confirmed' | 'Pending' };
type OrganizerSponsor = { id: string; eventId: string; company: string; tier: string; amount: number; contact: string; email: string; status: 'Prospect' | 'Contacted' | 'Confirmed' | 'Paid' };
type OrganizerAnnouncement = { id: string; eventId: string; title: string; message: string; createdAt: string };
type OrganizerProfile = { name: string; email: string; website: string; about: string };
type OrganizerRecordKind = 'speaker' | 'exhibitor' | 'sponsor' | 'announcement';
type OrganizerRecordDraft = { name: string; title: string; organisation: string; session: string; email: string; category: string; website: string; booth: string; tier: string; amount: string; contact: string; message: string };
const emptyOrganizerRecord: OrganizerRecordDraft = { name: '', title: '', organisation: '', session: '', email: '', category: '', website: '', booth: '', tier: 'Community', amount: '', contact: '', message: '' };

function readChatMessages(): Record<string, ChatMessage[]> {
  const fallback: Record<string, string[]> = {
    c1: ['Hi Ramiiz! Great connecting here. I would love to learn more about the networking platform you are building.', 'That sounds useful. Let’s find a time next week.'],
    c2: ['Hello! I can share the partner brief with you.'],
    c3: ['Great meeting you at the session!'],
  };
  const parsed = readStored<Record<string, Array<string | ChatMessage>>>('network-chat-messages', fallback);
  return Object.fromEntries(Object.entries(parsed).map(([conversationId, messages]) => [conversationId, messages.map((message, index) => {
    if (typeof message === 'string') {
      const isOutgoing = message.startsWith('You:') || (index % 2 === 1 && !message.startsWith('You:'));
      return { id: `${conversationId}-legacy-${index}`, text: message.replace(/^You:\s*/, ''), sender: isOutgoing ? 'me' : 'them', createdAt: Date.now() - (messages.length - index) * 60000, status: isOutgoing ? 'read' : 'delivered' } as ChatMessage;
    }
    return { ...message, status: message.status || (message.sender === 'me' ? 'sent' : 'delivered') } as ChatMessage;
  })]));
}

type ProfileData = { name: string; role: string; company: string; location: string; initials: string; tone: string; about: string; offers: string[]; lookingFor: string[]; website: string; industry: string; experience: string; skills: string[]; languages: string[]; socialLinks: string[]; avatarUrl?: string; coverUrl?: string; coverTheme?: string };
type CompanyVerificationStatus = 'not_requested' | 'pending_review' | 'verified' | 'needs_info' | 'rejected' | 'suspended';
type CompanyMember = { id: string; name: string; title: string; email: string; role: 'Owner' | 'Admin' | 'Member'; initials: string; tone: string; status: 'active' | 'invited' };
type CompanyProfile = {
  id: string; name: string; tagline: string; industry: string; companyType: string; size: string;
  headquarters: string; website: string; contactEmail: string; about: string; services: string[];
  founded: string; logoUrl: string; coverUrl: string; verificationStatus: CompanyVerificationStatus;
  verificationEmail?: string; verificationNote?: string; verifiedAt?: string; followers: number;
  ownerUserId: string; createdAt: string; team: CompanyMember[]; viewerIsOwner?: boolean; isFollowing?: boolean;
};
type CompanyFormData = {
  name: string; tagline: string; industry: string; companyType: string; size: string; headquarters: string;
  website: string; contactEmail: string; about: string; servicesText: string; founded: string; logoUrl: string; coverUrl: string;
};

type UserSettings = { profileVisibility: 'Public' | 'Connections only'; connectionRequestPolicy: 'Everyone' | 'Mutual connections' | 'Nobody'; showInDiscovery: boolean; showOnlineStatus: boolean; allowMessages: boolean; emailConnectionUpdates: boolean; emailEventReminders: boolean; pushMessages: boolean; pushConnections: boolean; inAppMessages: boolean; inAppConnections: boolean; inAppEvents: boolean; inAppCompanies: boolean; inAppContent: boolean; inAppAdvertising: boolean; inAppAccount: boolean; language: string; timezone: string };
type LocalDemoAccount = { id: string; email: string; profile: ProfileData; settings: UserSettings; createdAt: string; lastActiveAt: string };
type AuthView = 'signin' | 'create' | 'recover';
type VerificationStatus = 'not_requested' | 'pending_review' | 'awaiting_code' | 'auto_verified_demo' | 'verified' | 'needs_info' | 'rejected' | 'suspended';
type VerificationCategory = 'Professional affiliation' | 'Company representative' | 'Event organiser' | 'Identity';
type VerificationAutoCheck = { validEmail: boolean; businessEmail: boolean; validWebsite: boolean; domainMatch: boolean; passed: boolean; reasons: string[] };
type VerificationRequest = { id?: string; requesterName?: string; requesterRole?: string; status: VerificationStatus; category: VerificationCategory; organisation: string; workEmail: string; website: string; notes: string; submittedAt?: string; reference?: string; reviewNote?: string; autoCheck?: VerificationAutoCheck; demoCode?: string; emailCodeVerified?: boolean; reviewedAt?: string; reviewedBy?: string };

const defaultProfile: ProfileData = { ...currentUser, about: 'Building a global networking experience that helps professionals discover people, connect across events and create meaningful opportunities.', offers: ['Product vision', 'Business development', 'Technology events', 'Partnerships'], lookingFor: ['Technology collaborators', 'Global communities', 'Product feedback'], website: '', industry: 'Technology & Business', experience: '9+ years', skills: ['Networking', 'Business Development', 'Product Strategy'], languages: ['English'], socialLinks: [], coverTheme: 'aurora' };

const profileCoverPresets = [
  { id: 'aurora', name: 'Aurora', background: 'linear-gradient(115deg,#0d665a 0%,#168b7c 48%,#9ac9bb 100%)' },
  { id: 'midnight', name: 'Midnight', background: 'linear-gradient(115deg,#111827 0%,#273b60 55%,#6887aa 100%)' },
  { id: 'finance', name: 'Finance', background: 'linear-gradient(115deg,#182f4a 0%,#285c78 55%,#9fb9c5 100%)' },
  { id: 'technology', name: 'Technology', background: 'linear-gradient(115deg,#1b3153 0%,#3c63a0 55%,#8fb3df 100%)' },
  { id: 'manufacturing', name: 'Manufacturing', background: 'linear-gradient(115deg,#4a4236 0%,#8c795b 55%,#d6c7a8 100%)' },
  { id: 'consulting', name: 'Consulting', background: 'linear-gradient(115deg,#34495e 0%,#617b8d 55%,#c0d0d5 100%)' },
  { id: 'healthcare', name: 'Healthcare', background: 'linear-gradient(115deg,#1f655d 0%,#5d9c91 55%,#c0dfd6 100%)' },
  { id: 'abstract', name: 'Abstract', background: 'linear-gradient(115deg,#524166 0%,#8b6b9d 55%,#d7b9d4 100%)' },
];
function getProfileCoverStyle(value: Pick<ProfileData, 'coverUrl' | 'coverTheme'>): CSSProperties {
  if (value.coverUrl) return { backgroundImage: `url(\"${value.coverUrl}\")`, backgroundSize: 'cover', backgroundPosition: 'center' };
  const preset = profileCoverPresets.find((item) => item.id === value.coverTheme) || profileCoverPresets[0];
  return { background: preset.background };
}
const defaultSettings: UserSettings = { profileVisibility: 'Public', connectionRequestPolicy: 'Everyone', showInDiscovery: true, showOnlineStatus: true, allowMessages: true, emailConnectionUpdates: true, emailEventReminders: true, pushMessages: true, pushConnections: true, inAppMessages: true, inAppConnections: true, inAppEvents: true, inAppCompanies: true, inAppContent: true, inAppAdvertising: true, inAppAccount: true, language: 'English', timezone: 'Asia/Kolkata' };
const defaultVerification: VerificationRequest = { status: 'not_requested', category: 'Professional affiliation', organisation: '', workEmail: '', website: '', notes: '' };
const initialActivityItems: ActivityItem[] = [
  { id: 'activity-seed-1', category: 'Connections', title: 'Ayesha Rahman accepted your connection request', description: 'You are now connected. You can start a conversation or explore shared interests.', createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(), read: false, targetPage: 'network', source: 'sample', actor: 'Ayesha Rahman' },
  { id: 'activity-seed-2', category: 'Messages', title: 'Daniel Kim sent you a message', description: '“I would be happy to compare notes on regional technology partnerships.”', createdAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(), read: false, targetPage: 'messages', source: 'sample', actor: 'Daniel Kim' },
  { id: 'activity-seed-3', category: 'Events', title: 'Founders & Investors Connect is coming up', description: 'The event starts tomorrow. Review the attendee list and plan your meetings.', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(), read: false, targetPage: 'events', source: 'sample' },
  { id: 'activity-seed-4', category: 'Companies', title: 'Northstar Ventures published a company update', description: 'A new update is available from an organisation you follow.', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(), read: true, targetPage: 'companies', source: 'sample', actor: 'Northstar Ventures' },
  { id: 'activity-seed-5', category: 'Content', title: 'Mariam Al-Farsi mentioned a topic you follow', description: 'A new post discusses cross-border business expansion.', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 31).toISOString(), read: true, targetPage: 'content', source: 'sample', actor: 'Mariam Al-Farsi' },
  { id: 'activity-seed-6', category: 'Advertising', title: 'Your campaign is ready for review', description: 'Your “Promote: technology networking” campaign was submitted to the local review queue.', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 49).toISOString(), read: true, targetPage: 'promote', source: 'sample' },
  { id: 'activity-seed-7', category: 'Account', title: 'Complete your professional profile', description: 'Add your skills and what you are looking for to improve networking recommendations.', createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(), read: true, targetPage: 'profile', source: 'sample' },
];
const DEMO_VERIFICATION_CODE = '246810';
const initialVerificationQueue: VerificationRequest[] = [
  { id: 'seed-ver-1', reference: 'VER-4102011', requesterName: 'Ayesha Rahman', requesterRole: 'Founder & CEO', status: 'pending_review', category: 'Professional affiliation', organisation: 'Northstar Ventures', workEmail: 'ayesha@northstarventures.example', website: 'https://northstarventures.example', notes: 'Sample request for admin workflow demonstration.', submittedAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(), reviewNote: 'Awaiting independent evidence review.' },
  { id: 'seed-ver-2', reference: 'VER-4102012', requesterName: 'Daniel Kim', requesterRole: 'VP, Partnerships', status: 'needs_info', category: 'Company representative', organisation: 'Cloudline Systems', workEmail: 'daniel@cloudline.example', website: 'https://cloudline.example', notes: 'Sample request for admin workflow demonstration.', submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 19).toISOString(), reviewNote: 'Please provide a public company team-page link or other supporting evidence.' },
  { id: 'seed-ver-3', reference: 'VER-4102013', requesterName: 'Mariam Al-Farsi', requesterRole: 'Managing Director', status: 'verified', category: 'Professional affiliation', organisation: 'Mosaic Advisory', workEmail: 'mariam@mosaic.example', website: 'https://mosaic.example', notes: 'Sample previously approved request.', submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), reviewedBy: 'Demo Super Admin', reviewNote: 'Sample approved record.' },
];

const defaultCompanyForm: CompanyFormData = { name: '', tagline: '', industry: 'Technology', companyType: 'Private company', size: '1–10 employees', headquarters: '', website: '', contactEmail: '', about: '', servicesText: '', founded: '', logoUrl: '', coverUrl: '' };
const initialCompanies: CompanyProfile[] = [
  { id: 'co-network-labs', name: 'Network Labs', tagline: 'Building meaningful connections across the world.', industry: 'Technology', companyType: 'Private company', size: '1–10 employees', headquarters: 'Patna, India', website: 'https://network.example', contactEmail: 'hello@network.example', about: 'The team behind a global networking experience that helps professionals discover people, connect across events and create meaningful opportunities.', services: ['Professional networking', 'Event technology', 'Community tools'], founded: '2026', logoUrl: '', coverUrl: '', verificationStatus: 'not_requested', followers: 248, ownerUserId: 'current-user', createdAt: new Date().toISOString(), team: [{ id: 'team-owner', name: 'Ramiiz Raza', title: 'Founder & Product Builder', email: 'ramiiz@network.example', role: 'Owner', initials: 'RR', tone: 'mint', status: 'active' }] },
  { id: 'co-northstar', name: 'Northstar Ventures', tagline: 'Backing ambitious founders building what comes next.', industry: 'Venture Capital', companyType: 'Investment firm', size: '11–50 employees', headquarters: 'Dubai, UAE', website: 'https://northstar.example', contactEmail: 'hello@northstar.example', about: 'An early-stage investment team focused on technology ventures and cross-border growth.', services: ['Early-stage investment', 'Founder advisory', 'Market access'], founded: '2018', logoUrl: '', coverUrl: '', verificationStatus: 'verified', verifiedAt: new Date().toISOString(), followers: 1840, ownerUserId: 'demo-owner-1', createdAt: new Date().toISOString(), team: [{ id: 'p1', name: 'Ayesha Rahman', title: 'Founder & CEO', email: 'ayesha@northstar.example', role: 'Owner', initials: 'AR', tone: 'peach', status: 'active' }] },
  { id: 'co-cloudline', name: 'Cloudline Systems', tagline: 'Cloud infrastructure for teams moving forward.', industry: 'Technology', companyType: 'Private company', size: '51–200 employees', headquarters: 'Singapore', website: 'https://cloudline.example', contactEmail: 'contact@cloudline.example', about: 'An enterprise technology company working across cloud infrastructure, partnerships and digital transformation.', services: ['Cloud services', 'Enterprise integration', 'Technology consulting'], founded: '2016', logoUrl: '', coverUrl: '', verificationStatus: 'not_requested', followers: 920, ownerUserId: 'demo-owner-2', createdAt: new Date().toISOString(), team: [{ id: 'p2', name: 'Daniel Kim', title: 'VP, Partnerships', email: 'daniel@cloudline.example', role: 'Admin', initials: 'DK', tone: 'blue', status: 'active' }] },
  { id: 'co-mosaic', name: 'Mosaic Advisory', tagline: 'Connecting strategy with practical business growth.', industry: 'Business Services', companyType: 'Consultancy', size: '11–50 employees', headquarters: 'Riyadh, Saudi Arabia', website: 'https://mosaic.example', contactEmail: 'team@mosaic.example', about: 'A business advisory practice supporting organisations with strategy, partnerships and regional expansion.', services: ['Business advisory', 'Market entry', 'Partnership development'], founded: '2014', logoUrl: '', coverUrl: '', verificationStatus: 'verified', verifiedAt: new Date().toISOString(), followers: 1360, ownerUserId: 'demo-owner-3', createdAt: new Date().toISOString(), team: [{ id: 'p3', name: 'Mariam Al-Farsi', title: 'Managing Director', email: 'mariam@mosaic.example', role: 'Owner', initials: 'MA', tone: 'lavender', status: 'active' }] },
  { id: 'co-fieldwork', name: 'Fieldwork Labs', tagline: 'Thoughtful products, designed around people.', industry: 'Product & Design', companyType: 'Studio', size: '1–10 employees', headquarters: 'London, UK', website: 'https://fieldwork.example', contactEmail: 'hello@fieldwork.example', about: 'A product and design studio working with ambitious teams to shape useful digital experiences.', services: ['Product strategy', 'UX research', 'Digital design'], founded: '2020', logoUrl: '', coverUrl: '', verificationStatus: 'not_requested', followers: 574, ownerUserId: 'demo-owner-4', createdAt: new Date().toISOString(), team: [{ id: 'p4', name: 'Oliver Grant', title: 'Product Director', email: 'oliver@fieldwork.example', role: 'Admin', initials: 'OG', tone: 'sand', status: 'active' }] },
];
const FREE_EMAIL_DOMAINS = new Set(['gmail.com','googlemail.com','yahoo.com','yahoo.co.uk','outlook.com','hotmail.com','live.com','icloud.com','me.com','aol.com','proton.me','protonmail.com','mail.com','gmx.com','yandex.com']);
function getEmailDomain(value: string): string { return value.trim().toLowerCase().split('@')[1] || ''; }
function getWebsiteDomain(value: string): string {
  try { return new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`).hostname.toLowerCase().replace(/^www\./, ''); }
  catch { return ''; }
}
function runVerificationPreflight(request: VerificationRequest): VerificationAutoCheck {
  const email = request.workEmail.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const emailDomain = getEmailDomain(email);
  const businessEmail = validEmail && !FREE_EMAIL_DOMAINS.has(emailDomain);
  const websiteDomain = getWebsiteDomain(request.website);
  const validWebsite = Boolean(websiteDomain);
  const domainMatch = Boolean(emailDomain && websiteDomain && (emailDomain === websiteDomain || emailDomain.endsWith(`.${websiteDomain}`) || websiteDomain.endsWith(`.${emailDomain}`)));
  const reasons: string[] = [];
  if (!validEmail) reasons.push('The email address format needs correction.');
  if (validEmail && !businessEmail) reasons.push('A public email provider was used; a company-domain email or manual evidence is required.');
  if (!validWebsite) reasons.push('A valid organisation website is required for automated domain comparison.');
  if (validWebsite && businessEmail && !domainMatch) reasons.push('The email domain does not match the submitted organisation website.');
  if (request.category === 'Identity') reasons.push('Identity checks require an approved identity-verification provider and cannot be completed from profile details alone.');
  if (request.category === 'Event organiser') reasons.push('Event organiser checks require proof of control of the event listing or organiser account, so this category goes to review.');
  const supportedAutoCategory = request.category === 'Professional affiliation' || request.category === 'Company representative';
  return { validEmail, businessEmail, validWebsite, domainMatch, passed: validEmail && businessEmail && validWebsite && domainMatch && supportedAutoCategory, reasons };
}

function readStored<T>(key: string, fallback: T): T {
  return ACCOUNT_SCOPED_KEYS.has(key)
    ? networkApi.storage.readPrivate<T>(key, fallback)
    : networkApi.storage.readPublic<T>(key, fallback);
}

function readStoredArray<T>(key: string, fallback: T[]): T[] {
  return ACCOUNT_SCOPED_KEYS.has(key)
    ? networkApi.storage.readPrivateArray<T>(key, fallback)
    : networkApi.storage.readPublicArray<T>(key, fallback);
}

function initialsFromName(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'U';
}

function toLocalDateInput(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

type Campaign = {
  id: string;
  name: string;
  objective: string;
  status: string;
  spend: string;
  budget: string;
  postId?: string;
  contentPreview?: string;
  contentAuthor?: string;
  audience?: string;
  location?: string;
  industry?: string;
  role?: string;
  language?: string;
  placements?: string[];
  startDate?: string;
  endDate?: string;
  destinationUrl?: string;
  callToAction?: string;
  createdAt?: string;
  impressions?: number;
  reach?: number;
  clicks?: number;
  engagements?: number;
  leads?: number;
  conversions?: number;
  paymentStatus?: string;
  adminNote?: string;
};

type CampaignDashboardTab = 'overview' | 'analytics' | 'campaigns' | 'billing' | 'audience';
type AnalyticsRange = '7 days' | '30 days' | '90 days';
type AnalyticsMetric = 'impressions' | 'clicks' | 'spend' | 'leads';
type CampaignPlacement = 'Professional feed' | 'Industry feed' | 'Event communities' | 'Company discovery';

type ThemeMode = 'light' | 'dark';

const accentPresets = [
  { name: 'Aurora Emerald', value: '#10B981' },
  { name: 'Electric Blue', value: '#477BFF' },
  { name: 'Cosmic Violet', value: '#9471FF' },
  { name: 'Rose Glow', value: '#F06FAF' },
  { name: 'Solar Amber', value: '#EBA53C' },
  { name: 'Arctic Cyan', value: '#31C7D9' },
  { name: 'Coral Pulse', value: '#FF786E' },
  { name: 'Lime Aura', value: '#9CCB48' },
];

function readSavedTheme(): ThemeMode {
  try { return localDataGateway.getText('network-theme') === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}

function readSavedAccent(): string {
  try {
    const saved = localDataGateway.getText('network-accent');
    return saved && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : '#10B981';
  } catch { return '#10B981'; }
}

function getAccentForeground(hex: string): string {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.43 ? '#172033' : '#ffffff';
}

const navItems: { key: PageKey; label: string; icon: typeof House }[] = [
  { key: 'home', label: 'Home', icon: House },
  { key: 'content', label: 'Content hub', icon: Newspaper },
  { key: 'network', label: 'My Network', icon: Users },
  { key: 'shared', label: 'Shared Network', icon: Globe2 },
  { key: 'opportunities', label: 'Business opportunities', icon: BriefcaseBusiness },
  { key: 'discover', label: 'Discover people', icon: Compass },
  { key: 'nearby', label: 'Nearby', icon: MapPin },
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'organizer', label: 'Organiser workspace', icon: BriefcaseBusiness },
  { key: 'messages', label: 'Messages', icon: MessageCircle },
  { key: 'activity', label: 'Activity', icon: Bell },
  { key: 'companies', label: 'Companies', icon: Building2 },
];

function Avatar({ initials, tone = 'mint', size = 'md', online = false, image }: { initials: string; tone?: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; online?: boolean; image?: string }) {
  return (
    <div className={`avatar avatar-${tone} avatar-${size}`}>
      {image ? <img className="avatar-photo" src={image} alt="Profile" /> : <span>{initials}</span>}
      {online && <i className="online-dot" />}
    </div>
  );
}

function SectionTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="section-title-row">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function PersonCard({ person, connectionState, onConnect, onMessage, onProfile, preview = false }: { person: Person; connectionState: 'connected' | 'requested' | 'incoming' | 'none'; onConnect: () => void; onMessage: () => void; onProfile: () => void; preview?: boolean }) {
  const connected = connectionState === 'connected';
  const requested = connectionState === 'requested';
  const incoming = connectionState === 'incoming';
  return (
    <article className="person-card">
      <div className="person-card-top">
        <button className="person-card-avatar-button" onClick={onProfile} aria-label={`Open ${person.name} profile`}><Avatar initials={person.initials} tone={person.tone} size="lg" /></button>
        <button className="icon-button subtle" aria-label={`View ${person.name} profile`} onClick={onProfile}><MoreHorizontal size={18} /></button>
      </div>
      <div className="person-details">
        <div className="person-name-row">
          <button className="person-name-button" onClick={onProfile}>{person.name}</button>
          {person.verified && <ShieldCheck size={15} className="verified-icon" />}
        </div>
        <p className="person-role">{person.role} at {person.company}</p>
        <p className="person-location"><MapPin size={13} /> {person.location}</p>
        <div className="person-tags"><span>{person.industry}</span></div>
        <div className="person-purpose"><Sparkles size={13} /> {person.purpose}</div>
        <div className="mutual-row"><Users size={14} /> {person.mutual} mutual connections</div>
      </div>
      <div className="person-actions">
        <button className={`button ${connected || requested || incoming || preview ? 'button-secondary' : 'button-primary'} grow`} onClick={onConnect} disabled={connected || preview}>
          {preview ? <><Eye size={15} /> Demo preview</> : connected ? <><CheckCheck size={15} /> Connected</> : requested ? <><Clock3 size={15} /> Requested</> : incoming ? <><UserCheck size={15} /> Respond</> : <><UserPlus size={15} /> Connect</>}
        </button>
        <button className="button button-outline icon-only" onClick={onMessage} aria-label="Message" disabled={preview}><MessageCircle size={16} /></button>
      </div>
    </article>
  );
}

function EventCard({ event, joined, onJoin, onOpen }: { event: EventItem; joined: boolean; onJoin: () => void; onOpen: () => void }) {
  return (
    <article className="event-card">
      <div className={`event-art ${event.image}`}>
        <div className="event-art-glow" />
        <span className="event-category">{event.category}</span>
        <div className="event-date-badge"><strong>{event.day}</strong><span>{event.month}</span></div>
        <div className="event-art-label">{event.format === 'Online' ? 'VIRTUAL EVENT' : 'MEET • CONNECT • GROW'}</div>
      </div>
      <div className="event-card-body">
        <div className="event-host">HOSTED BY {event.host.toUpperCase()}</div>
        <h3><button className="event-title-link" onClick={onOpen}>{event.title}</button></h3>
        <div className="event-meta"><CalendarDays size={14} /> {event.date}{event.endDate && event.endDate !== event.startDate ? ` – ${new Date(`${event.endDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}</div>
        <div className="event-meta"><MapPin size={14} /> {event.location}</div><div className={`event-ticket-type-label ${event.priceType === 'Paid' ? 'is-paid' : 'is-free'}`}><CreditCard size={12}/>{event.priceType === 'Paid' ? 'Paid tickets available' : 'Free registration'}</div>{event.description && <p className="event-description-snippet">{event.description}</p>}
        <div className="event-bottom">
          <div className="attendee-count"><div className="mini-stack"><Avatar initials="AR" tone="peach" size="xs" /><Avatar initials="DK" tone="blue" size="xs" /><Avatar initials="MA" tone="lavender" size="xs" /></div><span>{event.attendees} attending</span></div>
          <div className="event-card-actions"><button className="text-button event-details-button" onClick={onOpen}>Details</button><button className={`button button-small ${joined ? 'button-secondary' : 'button-primary'}`} onClick={onJoin}>{joined ? 'Joined' : event.priceType === 'Paid' ? 'Tickets' : 'Register'}</button></div>
        </div>
      </div>
    </article>
  );
}

function PostCard({ post, liked, saved, canPromote, commentCount, onLike, onSave, onPromote, onComment, onShare, onReport }: {
  post: Post; liked: boolean; saved: boolean; canPromote: boolean; commentCount: number; onLike: () => void; onSave: () => void; onPromote: () => void; onComment: () => void; onShare: () => void; onReport: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <article className="post-card">
      <div className="post-topline">
        <Avatar initials={post.initials} tone={post.tone} size="md" />
        <div className="post-author-details">
          <div className="post-author-name">{post.author}</div>
          <div className="post-author-role">{post.role} at {post.company}</div>
          <div className="post-time">{post.time} <span>·</span> <Globe2 size={12} /> {post.audience || 'Public'}</div>
        </div>
        <div className="post-menu-wrap"><button className="icon-button subtle" aria-label="Post menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><MoreHorizontal size={19} /></button>{menuOpen && <div className="post-menu-popover"><button onClick={() => { onSave(); setMenuOpen(false); }}>{saved ? <Check size={14}/> : <Bookmark size={14}/>} {saved ? 'Remove saved item' : 'Save post'}</button><button onClick={() => { onShare(); setMenuOpen(false); }}><Share2 size={14}/> Copy post text</button>{canPromote && <button onClick={() => { onPromote(); setMenuOpen(false); }}><Megaphone size={14}/> Promote post</button>}<button onClick={() => { onReport(); setMenuOpen(false); }}><ShieldCheck size={14}/> Report post</button></div>}</div>
      </div>
      {post.sponsored && <div className="sponsored-label"><Megaphone size={12} /> Sponsored</div>}
      {post.contentType === 'Article' && <div className="content-type-label article-type-label"><BookOpen size={12}/> ARTICLE</div>}
      {post.contentType === 'Video' && <div className="content-type-label video-type-label"><Video size={12}/> VIDEO</div>}
      {post.title && <h3 className="post-article-title">{post.title}</h3>}
      {post.content && <p className="post-content">{post.content}</p>}
      {post.attachment && <div className="post-attachment-preview">{post.attachment.type.startsWith('video/') ? <video src={post.attachment.dataUrl} controls preload="metadata" /> : <img src={post.attachment.dataUrl} alt={post.attachment.name} />}</div>}
      {post.linkUrl && <a className="post-link-attachment" href={post.linkUrl} target="_blank" rel="noreferrer"><LinkIcon size={15}/><span><strong>Attached link</strong><small>{post.linkUrl}</small></span><ArrowUpRight size={14}/></a>}
      <div className="post-tags">{post.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
      <div className="post-insights"><div className="reaction-stack"><span>♥</span><span>👏</span><span>💡</span></div><span>{post.likes + (liked ? 1 : 0)} reactions</span><span className="insight-spacer" /> <span>{commentCount} comments</span><span>{post.shares} shares</span>{typeof post.views === 'number' && <span><Eye size={11}/> {post.views.toLocaleString()} views</span>}</div>
      <div className="post-actions">
        <button className={`post-action ${liked ? 'is-active' : ''}`} onClick={onLike}><Heart size={17} fill={liked ? 'currentColor' : 'none'} /> Like</button>
        <button className="post-action" onClick={onComment}><MessageCircle size={17} /> Comment</button>
        <button className="post-action" onClick={onShare}><Share2 size={17} /> Share</button>
        <button className={`post-action save-action ${saved ? 'is-active' : ''}`} onClick={onSave} aria-label="Save post"><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /></button>
      </div>
      {canPromote && <div className="post-promote-row">
        <div><Sparkles size={14} /><span>Want more people to see this?</span></div>
        <button onClick={onPromote}>Promote post <ArrowUpRight size={14} /></button>
      </div>}
    </article>
  );
}

function sharedMemberToPerson(member: SharedDirectoryPerson): Person {
  return {
    id: member.id,
    name: member.name,
    role: member.headline || 'Professional',
    company: member.company || 'Independent',
    location: member.location || 'Location not added',
    industry: member.industry || 'Business',
    initials: initialsFromName(member.name),
    tone: 'mint',
    mutual: 0,
    purpose: member.about || 'Member of the NETWORK business community',
  };
}

function profileFromNetworkAccount(remote: { name: string; headline: string; company: string; location: string; industry: string; about?: string; website?: string }, fallback: ProfileData = defaultProfile): ProfileData {
  const name = remote.name?.trim() || fallback.name;
  return {
    ...fallback,
    name,
    role: remote.headline || 'Professional',
    company: remote.company || 'Independent',
    location: remote.location || 'Location not added',
    industry: remote.industry || 'Business',
    about: remote.about ?? fallback.about,
    website: remote.website ?? fallback.website,
    initials: initialsFromName(name),
  };
}

function App() {
  const [page, setPage] = useState<PageKey>('home');
  const [profile, setProfile] = useState<ProfileData>(() => readStored('network-profile', defaultProfile));
  const [profileDraft, setProfileDraft] = useState<ProfileData>(() => readStored('network-profile', defaultProfile));
  const [settings, setSettings] = useState<UserSettings>(() => readStored('network-settings', defaultSettings));
  const [accountEmail, setAccountEmail] = useState(() => readStored('network-account-email', ''));
  const [activeAccountId, setActiveAccountId] = useState(() => readStored('network-active-account-id', 'local-primary'));
  const [localAccounts, setLocalAccounts] = useState<LocalDemoAccount[]>(() => {
    const saved = readStoredArray<LocalDemoAccount>('network-local-accounts', []);
    if (saved.length) return saved;
    const initialProfile = readStored('network-profile', defaultProfile);
    const initialSettings = readStored('network-settings', defaultSettings);
    const now = new Date().toISOString();
    return [{ id: 'local-primary', email: readStored('network-account-email', ''), profile: initialProfile, settings: initialSettings, createdAt: now, lastActiveAt: now }];
  });
  const [isAuthenticated, setIsAuthenticated] = useState(() => hasSharedNetworkSession() || localDataGateway.getText('network-session-authenticated', 'false') === 'true');
  const [authView, setAuthView] = useState<AuthView>('signin');
  const [authEmailDraft, setAuthEmailDraft] = useState(() => readStored('network-account-email', ''));
  const [authPasswordDraft, setAuthPasswordDraft] = useState('');
  const [signupPasswordDraft, setSignupPasswordDraft] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [signupNameDraft, setSignupNameDraft] = useState('');
  const [signupEmailDraft, setSignupEmailDraft] = useState('');
  const [signupRoleDraft, setSignupRoleDraft] = useState('Founder / Professional');
  const [signupCompanyDraft, setSignupCompanyDraft] = useState('');
  const [signupLocationDraft, setSignupLocationDraft] = useState('');
  const [verification, setVerification] = useState<VerificationRequest>(() => { const saved = readStored<VerificationRequest>('network-verification-request', defaultVerification); return { ...saved, status: (saved.status as string) === 'pending' ? 'pending_review' : saved.status }; });
  const [verificationDraft, setVerificationDraft] = useState<VerificationRequest>(defaultVerification);
  const [verificationQueue, setVerificationQueue] = useState<VerificationRequest[]>(() => readStoredArray('network-verification-queue', initialVerificationQueue));
  const [verificationCodeDraft, setVerificationCodeDraft] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState<'All' | 'Needs review' | 'Verified' | 'Rejected'>('Needs review');
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [adminWorkspaceTab, setAdminWorkspaceTab] = useState<'members' | 'companies' | 'ads'>('members');
  const [companies, setCompanies] = useState<CompanyProfile[]>(() => readStoredArray('network-companies', initialCompanies));
  const [sharedCompanyMode, setSharedCompanyMode] = useState(false);
  const [sharedCompanyIds, setSharedCompanyIds] = useState<string[]>([]);
  const [sharedCompanyError, setSharedCompanyError] = useState('');
  const [followedCompanies, setFollowedCompanies] = useState<string[]>(() => readStoredArray('network-followed-companies', ['co-northstar', 'co-mosaic']));
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [companySection, setCompanySection] = useState<'overview' | 'team' | 'updates'>('overview');
  const [companySearch, setCompanySearch] = useState('');
  const [companyIndustryFilter, setCompanyIndustryFilter] = useState('All industries');
  const [companyDraft, setCompanyDraft] = useState<CompanyFormData>(defaultCompanyForm);
  const [companyEditingId, setCompanyEditingId] = useState<string | null>(null);
  const [companyTeamDraft, setCompanyTeamDraft] = useState({ name: '', title: '', email: '', role: 'Member' as CompanyMember['role'] });
  const [companyVerificationDraft, setCompanyVerificationDraft] = useState({ email: '', note: '' });
  const [postAsCompanyId, setPostAsCompanyId] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(readSavedTheme);
  const [accentColor, setAccentColor] = useState(readSavedAccent);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [moreNavOpen, setMoreNavOpen] = useState(false);
  const [activityItems, setActivityItems] = useState<ActivityItem[]>(() => readStoredArray('network-activity-items', initialActivityItems));
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('All');
  const [activitySearch, setActivitySearch] = useState('');
  const [settingsSection, setSettingsSection] = useState<'account' | 'privacy' | 'notifications' | 'preferences' | 'data'>('account');
  const importBackupInputRef = useRef<HTMLInputElement | null>(null);
  const [, setStorageRefreshTick] = useState(0);
  const forceStorageRefresh = () => setStorageRefreshTick((tick) => tick + 1);
  const [search, setSearch] = useState('');
  const [discoveryFilter, setDiscoveryFilter] = useState('Recommended');
  const [directorySearchResults, setDirectorySearchResults] = useState<SharedDirectorySearch | null>(null);
  const [directorySearchStatus, setDirectorySearchStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [directorySearchError, setDirectorySearchError] = useState('');
  const [selectedSharedMemberId, setSelectedSharedMemberId] = useState<string | null>(null);
  const [globalAccountMode, setGlobalAccountMode] = useState<'register' | 'login'>('register');
  const [globalAccountEmail, setGlobalAccountEmail] = useState(() => readStored('network-account-email', ''));
  const [globalAccountPassword, setGlobalAccountPassword] = useState('');
  const [pendingConnectionTarget, setPendingConnectionTarget] = useState<string | null>(null);
  const [globalAccountBusy, setGlobalAccountBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Restore the single NETWORK account on refresh. The server profile is the
  // source of truth for searchable identity; browser-only presentation fields
  // (cover preset, avatar, skills) are retained from the local workspace.
  useEffect(() => {
    if (!hasSharedNetworkSession()) return;
    let active = true;
    sharedBusinessRequest<{ user: { id: string; email: string }; profile: { name: string; headline: string; company: string; location: string; industry: string; about?: string; website?: string } }>('/v1/auth/me')
      .then(({ user, profile: remoteProfile }) => {
        if (!active) return;
        const current = readStored<ProfileData>('network-profile', defaultProfile);
        const restored = profileFromNetworkAccount(remoteProfile, current);
        const linkedId = localDataGateway.getText(`network-global-profile-id-${activeAccountId}`, '');
        if (linkedId !== user.id) localDataGateway.setText(`network-global-profile-id-${activeAccountId}`, user.id);
        setProfile(restored);
        setProfileDraft(restored);
        setAccountEmail(user.email);
        setAuthEmailDraft(user.email);
        setIsAuthenticated(true);
        networkApi.session.setAuthenticated(true);
      })
      .catch(() => {
        if (!active) return;
        clearSharedNetworkSession();
        setIsAuthenticated(false);
        networkApi.session.setAuthenticated(false);
      });
    return () => { active = false; };
  // Run once on application mount; account switching is handled explicitly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (page !== 'discover') return;
    let cancelled = false;
    const query = search.trim();
    const timer = window.setTimeout(() => {
      setDirectorySearchStatus('loading');
      setDirectorySearchError('');
      setDirectorySearchResults(null);
      searchSharedDirectory(query, query ? 15 : 8)
        .then((result) => {
          if (cancelled) return;
          setDirectorySearchResults(result);
          setDirectorySearchStatus('ready');
        })
        .catch((error) => {
          if (cancelled) return;
          setDirectorySearchError(error instanceof Error ? error.message : 'The shared directory could not be reached.');
          setDirectorySearchStatus('error');
        });
    }, query ? 220 : 80);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [page, search]);
  const [posts, setPosts] = useState<Post[]>(() => readStoredArray('network-posts', initialPosts));
  const [eventList, setEventList] = useState<EventItem[]>(() => readStoredArray('network-events', events));
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>(() => readStored('network-comments', {}));
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [commentsDraft, setCommentsDraft] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [eventForm, setEventForm] = useState<EventFormData>({ title: '', category: 'Business Networking', description: '', startDate: '', endDate: '', startTime: '09:00', endTime: '17:00', location: '', format: 'In person', host: profile.company || profile.name, audience: 'Public', eventUrl: '', registrationUrl: '', capacity: '', priceType: 'Free', ticketPrice: '' });
  const [eventTicketTiers, setEventTicketTiers] = useState<Record<string, EventTicketTier[]>>(() => readStored('network-event-ticket-tiers', {}));
  const [eventTicketTierDrafts, setEventTicketTierDrafts] = useState<EventTicketTierDraft[]>([{ id: 'tier-general', name: 'General Admission', price: '', currency: 'USD', quantityLimit: '' }]);
  const [eventRegistrations, setEventRegistrations] = useState<EventRegistration[]>(() => networkApi.storage.readPublicArray<EventRegistration>('network-event-registrations', []));
  const [sharedEventMode, setSharedEventMode] = useState(false);
  const [sharedEventUserId, setSharedEventUserId] = useState('');
  const [sharedEventProfile, setSharedEventProfile] = useState<SharedBusinessProfile | null>(null);
  const [sharedEventIds, setSharedEventIds] = useState<string[]>([]);
  const [sharedRegistrationIds, setSharedRegistrationIds] = useState<string[]>([]);
  const [sharedEventError, setSharedEventError] = useState('');
  const eventViewerAccountId = sharedEventMode && sharedEventUserId ? sharedEventUserId : activeAccountId;
  const eventViewerName = sharedEventMode && sharedEventProfile ? sharedEventProfile.name : profile.name;
  const eventViewerEmail = sharedEventMode && sharedEventProfile?.email ? sharedEventProfile.email : accountEmail;
  const eventViewerCompany = sharedEventMode && sharedEventProfile ? sharedEventProfile.company : profile.company;
  const eventViewerRole = sharedEventMode && sharedEventProfile ? sharedEventProfile.headline : profile.role;
  const [eventRegistrationDraft, setEventRegistrationDraft] = useState({ name: profile.name, email: accountEmail, company: profile.company, quantity: '1', ticketTierId: '' });
  const [ticketCheckoutAcknowledged, setTicketCheckoutAcknowledged] = useState(false);
  const [selectedEventRegistrationId, setSelectedEventRegistrationId] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventCreateFromOrganizer, setEventCreateFromOrganizer] = useState(false);
  const [organizerTab, setOrganizerTab] = useState<OrganizerTab>('overview');
  const [organizerSelectedEventId, setOrganizerSelectedEventId] = useState(() => readStored('network-organizer-selected-event', ''));
  const [organizerProfile, setOrganizerProfile] = useState<OrganizerProfile>(() => readStored('network-organizer-profile', { name: profile.company && profile.company !== 'Independent' ? profile.company : `${profile.name} Events`, email: '', website: '', about: 'Professional event experiences and networking communities.' }));
  const [organizerProfileDraft, setOrganizerProfileDraft] = useState<OrganizerProfile>(() => readStored('network-organizer-profile', { name: profile.company && profile.company !== 'Independent' ? profile.company : `${profile.name} Events`, email: '', website: '', about: 'Professional event experiences and networking communities.' }));
  const [organizerEventMeta, setOrganizerEventMeta] = useState<OrganizerEventMeta[]>(() => readStoredArray('network-organizer-event-meta', []));
  const [organizerAttendees, setOrganizerAttendees] = useState<OrganizerAttendee[]>(() => readStoredArray('network-organizer-attendees', []));
  const [organizerSpeakers, setOrganizerSpeakers] = useState<OrganizerSpeaker[]>(() => readStoredArray('network-organizer-speakers', []));
  const [organizerExhibitors, setOrganizerExhibitors] = useState<OrganizerExhibitor[]>(() => readStoredArray('network-organizer-exhibitors', []));
  const [organizerSponsors, setOrganizerSponsors] = useState<OrganizerSponsor[]>(() => readStoredArray('network-organizer-sponsors', []));
  const [organizerAnnouncements, setOrganizerAnnouncements] = useState<OrganizerAnnouncement[]>(() => readStoredArray('network-organizer-announcements', []));
  const [organizerRecordKind, setOrganizerRecordKind] = useState<OrganizerRecordKind>('speaker');
  const [organizerRecordDraft, setOrganizerRecordDraft] = useState<OrganizerRecordDraft>(emptyOrganizerRecord);
  const [organizerAttendeeSearch, setOrganizerAttendeeSearch] = useState('');
  const [organizerEventSearch, setOrganizerEventSearch] = useState('');
  const [conversationSearch, setConversationSearch] = useState('');
  const [newMessageSearch, setNewMessageSearch] = useState('');
  const [feedSort, setFeedSort] = useState<'relevant' | 'newest' | 'popular'>('relevant');
  const [homeFeedTab, setHomeFeedTab] = useState<'for-you' | 'following'>('for-you');
  const [contentTab, setContentTab] = useState<'for-you' | 'following' | 'articles' | 'videos' | 'trending'>('for-you');
  const [contentSearch, setContentSearch] = useState('');
  const [contentTopic, setContentTopic] = useState('All topics');
  const [followedAuthors, setFollowedAuthors] = useState<string[]>(() => readStoredArray('network-followed-authors', ['Ayesha Rahman', 'Daniel Kim', 'Mariam Al-Farsi']));
  const [likedPosts, setLikedPosts] = useState<string[]>(() => readStoredArray('network-liked-posts', []));
  const [reportedPosts, setReportedPosts] = useState<string[]>(() => readStoredArray('network-reported-posts', []));
  const [savedPosts, setSavedPosts] = useState<string[]>(() => readStoredArray('network-saved-posts', []));
  const [connectedPeople, setConnectedPeople] = useState<string[]>(() => readStoredArray('network-connections', []));
  const [acceptedConnections, setAcceptedConnections] = useState<string[]>(() => readStoredArray('network-accepted-connections', ['p1', 'p2']));
  const [incomingRequests, setIncomingRequests] = useState<string[]>(() => readStoredArray('network-incoming-requests', ['p3', 'p4']));
  const [sharedConnectionMembers, setSharedConnectionMembers] = useState<SharedDirectoryPerson[]>([]);
  const [sharedReceivedRequests, setSharedReceivedRequests] = useState<SharedConnectionRequest[]>([]);
  const [sharedSentRequests, setSharedSentRequests] = useState<SharedConnectionRequest[]>([]);
  const [sharedSuggestedMembers, setSharedSuggestedMembers] = useState<SharedDirectoryPerson[]>([]);
  const [sharedConnectionLoading, setSharedConnectionLoading] = useState(false);
  const [sharedConnectionError, setSharedConnectionError] = useState('');
  const [sharedSessionRevision, setSharedSessionRevision] = useState(0);
  const [networkTab, setNetworkTab] = useState<'connections' | 'received' | 'sent' | 'suggestions'>('connections');
  const [networkSearch, setNetworkSearch] = useState('');
  const [joinedEvents, setJoinedEvents] = useState<string[]>(() => readStoredArray('network-joined-events', []));
  const [nearbyEnabled, setNearbyEnabled] = useState(() => readStored('network-nearby-enabled', false));
  const [nearbyLocation, setNearbyLocation] = useState(() => readStored('network-nearby-location', profile.location || 'Patna, India'));
  const [nearbyRadius, setNearbyRadius] = useState(() => readStored('network-nearby-radius', 10));
  const [nearbyIndustry, setNearbyIndustry] = useState('All industries');
  const [nearbyIntent, setNearbyIntent] = useState('Any purpose');
  const [nearbySearch, setNearbySearch] = useState('');
  const [nearbyInvites, setNearbyInvites] = useState<string[]>(() => readStoredArray('network-nearby-invites', []));
  const [nearbyAllowInvites, setNearbyAllowInvites] = useState(() => readStored('network-nearby-allow-invites', true));
  const [nearbyShareApproximate, setNearbyShareApproximate] = useState(() => readStored('network-nearby-share-approximate', true));
  const [deviceLocationStatus, setDeviceLocationStatus] = useState<'not-requested' | 'granted' | 'denied' | 'unsupported'>('not-requested');
  const [deviceAreaLabel, setDeviceAreaLabel] = useState('');
  const [modal, setModal] = useState<ModalKind>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [postDraft, setPostDraft] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postType, setPostType] = useState('Post');
  const [postAttachment, setPostAttachment] = useState<Post['attachment']>();
  const [postLinkDraft, setPostLinkDraft] = useState('');
  const [showPostLink, setShowPostLink] = useState(false);
  const [postAudience, setPostAudience] = useState<PostAudience>('Public');
  const [toast, setToast] = useState('');
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => readStoredArray<Campaign>('network-campaigns', initialCampaigns as Campaign[]));
  const [campaignDashboardTab, setCampaignDashboardTab] = useState<CampaignDashboardTab>('overview');
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('30 days');
  const [analyticsCampaignFilter, setAnalyticsCampaignFilter] = useState('all');
  const [analyticsMetric, setAnalyticsMetric] = useState<AnalyticsMetric>('impressions');
  const [analyticsPreviewMode, setAnalyticsPreviewMode] = useState(true);
  const [campaignWizardStep, setCampaignWizardStep] = useState<1 | 2 | 3>(1);
  const [campaignNameDraft, setCampaignNameDraft] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('Awareness');
  const [campaignAudience, setCampaignAudience] = useState('Technology professionals');
  const [campaignLocation, setCampaignLocation] = useState('United Arab Emirates');
  const [campaignIndustry, setCampaignIndustry] = useState('Technology');
  const [campaignRole, setCampaignRole] = useState('All professional roles');
  const [campaignLanguage, setCampaignLanguage] = useState('Any language');
  const [campaignPlacements, setCampaignPlacements] = useState<CampaignPlacement[]>(['Professional feed', 'Industry feed']);
  const [campaignBudget, setCampaignBudget] = useState(75);
  const [campaignDays, setCampaignDays] = useState(7);
  const [campaignStartDate, setCampaignStartDate] = useState(() => toLocalDateInput());
  const [campaignDestinationUrl, setCampaignDestinationUrl] = useState('');
  const [campaignCallToAction, setCampaignCallToAction] = useState('Learn more');
  const [campaignStatusFilter, setCampaignStatusFilter] = useState('All');
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [adminCampaignSearch, setAdminCampaignSearch] = useState('');
  const [activeConversation, setActiveConversation] = useState('c1');
  const [messageDraft, setMessageDraft] = useState('');
  const [chatMessages, setChatMessages] = useState<Record<string, ChatMessage[]>>(readChatMessages);
  const [messageRequests, setMessageRequests] = useState<MessageRequest[]>(() => readStoredArray('network-message-requests', [
    { id: 'mr1', personId: 'p7', text: 'Hi Ramiiz, I am building founder communities in Europe and would love to connect.', receivedAt: Date.now() - 3600000 },
    { id: 'mr2', personId: 'p8', text: 'Hello! I came across your networking project. Are you open to discussing a technology partnership?', receivedAt: Date.now() - 86400000 },
  ]));
  const [archivedConversations, setArchivedConversations] = useState<string[]>(() => readStoredArray<string>('network-archived-conversations', []));
  const [blockedPeople, setBlockedPeople] = useState<string[]>(() => readStoredArray<string>('network-blocked-people', []));
  const [deletedConversations, setDeletedConversations] = useState<string[]>(() => readStoredArray<string>('network-deleted-conversations', []));
  const [reportedConversations, setReportedConversations] = useState<string[]>(() => readStoredArray<string>('network-reported-conversations', []));
  const [readConversations, setReadConversations] = useState<string[]>(() => readStoredArray<string>('network-read-conversations', []));
  const [messageTab, setMessageTab] = useState<MessageTab>('all');
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [showTypingPreview, setShowTypingPreview] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [messageAttachmentDraft, setMessageAttachmentDraft] = useState<ChatAttachment | null>(null);
  const [mobileConversationOpen, setMobileConversationOpen] = useState(false);

  const refreshSharedCompanyData = async () => {
    const response = await sharedBusinessRequest<{ companies: CompanyProfile[] }>('/v1/companies');
    const remoteCompanies = response.companies || [];
    const remoteIds = new Set(remoteCompanies.map((item) => item.id));
    const previousIds = new Set(sharedCompanyIds);
    setCompanies((current) => [...remoteCompanies, ...current.filter((item) => !remoteIds.has(item.id) && !previousIds.has(item.id))]);
    setFollowedCompanies((current) => [...new Set([
      ...current.filter((id) => !previousIds.has(id)),
      ...remoteCompanies.filter((item) => item.isFollowing).map((item) => item.id),
    ])]);
    setSharedCompanyIds([...remoteIds]);
    setSharedCompanyMode(true);
    setSharedCompanyError('');
    return remoteCompanies;
  };

  useEffect(() => {
    if (page !== 'companies' && page !== 'discover') return;
    if (!hasSharedNetworkSession()) {
      setCompanies((current) => current.filter((item) => !sharedCompanyIds.includes(item.id)));
      setFollowedCompanies((current) => current.filter((id) => !sharedCompanyIds.includes(id)));
      setSharedCompanyIds([]);
      setSharedCompanyMode(false);
      setSharedCompanyError('');
      return;
    }
    let active = true;
    refreshSharedCompanyData().catch((error) => {
      if (!active) return;
      setSharedCompanyError(error instanceof Error ? error.message : 'Could not load shared company records.');
      setSharedCompanyMode(false);
    });
    return () => { active = false; };
  }, [page]);

  const refreshSharedEventData = async () => {
    const [identity, eventData, registrationData] = await Promise.all([
      sharedBusinessRequest<{ user: { id: string; email: string }; profile: { name: string; headline: string; company: string; location: string; industry: string } }>('/v1/auth/me'),
      sharedBusinessRequest<{ events: SharedEventRecord[] }>('/v1/events'),
      sharedBusinessRequest<{ registrations: EventRegistration[] }>('/v1/event-registrations'),
    ]);
    const userId = identity.user.id;
    const remoteEvents = eventData.events || [];
    const remoteIds = new Set(remoteEvents.map((item) => item.id));
    const tiers: Record<string, EventTicketTier[]> = {};
    remoteEvents.forEach((item) => { tiers[item.id] = item.ticketTiers || []; });
    setSharedEventUserId(userId);
    setSharedEventProfile({ id: userId, name: identity.profile.name, headline: identity.profile.headline, company: identity.profile.company, location: identity.profile.location, industry: identity.profile.industry, email: identity.user.email });
    setSharedEventIds([...remoteIds]);
    setEventList((current) => [...remoteEvents.map((item) => item as EventItem), ...current.filter((item) => !remoteIds.has(item.id) && !sharedEventIds.includes(item.id))]);
    setEventTicketTiers((current) => ({ ...current, ...tiers }));
    setOrganizerEventMeta((current) => {
      const next = remoteEvents.map((item) => ({ eventId: item.id, status: item.status || 'Published', organizerName: item.organizerName || item.host, updatedAt: new Date().toISOString() } as OrganizerEventMeta));
      const remoteSet = new Set(next.map((item) => item.eventId));
      return [...next, ...current.filter((item) => !remoteSet.has(item.eventId))];
    });
    const remoteRegistrations = registrationData.registrations || [];
    const remoteRegistrationIds = new Set(remoteRegistrations.map((item) => item.id));
    setSharedRegistrationIds([...remoteRegistrationIds]);
    setEventRegistrations((current) => [...remoteRegistrations, ...current.filter((item) => !remoteRegistrationIds.has(item.id) && !sharedRegistrationIds.includes(item.id))]);
    setJoinedEvents((current) => [...new Set([...current.filter((id) => !sharedEventIds.includes(id)), ...remoteRegistrations.filter((item) => item.attendeeAccountId === userId && item.status !== 'Cancelled').map((item) => item.eventId)])]);
    setSharedEventError('');
    setSharedEventMode(true);
    return { userId, events: remoteEvents, registrations: remoteRegistrations };
  };

  useEffect(() => {
    if (page !== 'events' && page !== 'organizer') return;
    if (!hasSharedNetworkSession()) {
      setEventList((current) => current.filter((item) => !sharedEventIds.includes(item.id)));
      setEventRegistrations((current) => current.filter((item) => !sharedRegistrationIds.includes(item.id)));
      setEventTicketTiers((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !sharedEventIds.includes(id))));
      setOrganizerEventMeta((current) => current.filter((item) => !sharedEventIds.includes(item.eventId)));
      setJoinedEvents((current) => current.filter((id) => !sharedEventIds.includes(id)));
      setSharedEventMode(false);
      setSharedEventUserId('');
      setSharedEventProfile(null);
      setSharedEventIds([]);
      setSharedRegistrationIds([]);
      setSharedEventError('');
      return;
    }
    let active = true;
    refreshSharedEventData().catch((error) => {
      if (!active) return;
      setSharedEventError(error instanceof Error ? error.message : 'Could not load shared event records.');
      setSharedEventMode(false);
    });
    return () => { active = false; };
  }, [page]);

  useEffect(() => {
    try {
      networkApi.storage.writeText('network-theme', theme);
      networkApi.storage.writeText('network-accent', accentColor);
    } catch {
      // Preferences still work for the current session when storage is unavailable.
    }
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#090e1b' : '#f5f7fc');
  }, [theme, accentColor]);

  useEffect(() => {
    if (!hasSharedNetworkSession()) return;
    const timeout = window.setTimeout(() => {
      updateSharedNetworkProfile({
        name: profile.name,
        headline: profile.role,
        company: profile.company,
        location: profile.location,
        industry: profile.industry,
        about: profile.about,
        website: profile.website,
        visibility: settings.profileVisibility === 'Public' ? 'public' : 'connections',
        showInDiscovery: settings.showInDiscovery,
      }).catch(() => { /* Keep profile editing available if the shared API is briefly offline. */ });
    }, 650);
    return () => window.clearTimeout(timeout);
  }, [profile.name, profile.role, profile.company, profile.location, profile.industry, profile.about, profile.website, settings.profileVisibility, settings.showInDiscovery]);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLocalAccounts((current) => {
      const now = new Date().toISOString();
      const existing = current.find((account) => account.id === activeAccountId);
      if (!existing) return [...current, { id: activeAccountId || 'local-primary', email: accountEmail, profile, settings, createdAt: now, lastActiveAt: now }];
      if (existing.email === accountEmail && JSON.stringify(existing.profile) === JSON.stringify(profile) && JSON.stringify(existing.settings) === JSON.stringify(settings)) return current;
      return current.map((account) => account.id === activeAccountId ? { ...account, email: accountEmail, profile, settings, lastActiveAt: now } : account);
    });
  }, [activeAccountId, accountEmail, profile, settings, isAuthenticated]);

  useEffect(() => {
    // Shared demo-network records remain visible to every local identity.
    networkApi.session.setActiveAccountId(activeAccountId);
    networkApi.session.setAuthenticated(isAuthenticated);
    const sharedEntries: Array<[string, unknown]> = [
      ['network-local-accounts', localAccounts],
      ['network-verification-queue', verificationQueue],
      ['network-comments', commentsByPost],
    ];
    sharedEntries.forEach(([key, value]) => networkApi.storage.writePublic(key, value));
    if (!sharedEventMode) {
      networkApi.storage.writePublic('network-event-ticket-tiers', eventTicketTiers);
      networkApi.storage.writePublic('network-event-registrations', eventRegistrations);
      networkApi.resources.events.save(eventList);
    }
    networkApi.resources.posts.save(posts);
    if (!sharedCompanyMode) networkApi.resources.companies.save(companies);

    // Domain services own the principal resource records; the remaining
    // preferences and workflow state are persisted through the same API store.
    networkApi.profiles.saveCurrent(profile, activeAccountId);
    networkApi.connections.saveSnapshot({ sent: connectedPeople, received: incomingRequests, accepted: acceptedConnections }, activeAccountId);
    networkApi.resources.messages.save(chatMessages, activeAccountId);
    networkApi.resources.campaigns.save(campaigns, activeAccountId);
    networkApi.resources.activity.save(activityItems, activeAccountId);

    const accountEntries: Array<[string, unknown]> = [
      ['network-settings', settings], ['network-account-email', accountEmail],
      ['network-verification-request', verification], ['network-followed-companies', followedCompanies],
      ['network-saved-posts', savedPosts], ['network-liked-posts', likedPosts], ['network-reported-posts', reportedPosts],
      ['network-followed-authors', followedAuthors], ['network-joined-events', joinedEvents],
      ['network-message-requests', messageRequests], ['network-archived-conversations', archivedConversations], ['network-blocked-people', blockedPeople],
      ['network-deleted-conversations', deletedConversations], ['network-reported-conversations', reportedConversations], ['network-read-conversations', readConversations],
      ['network-nearby-enabled', nearbyEnabled], ['network-nearby-location', nearbyLocation], ['network-nearby-radius', nearbyRadius],
      ['network-nearby-invites', nearbyInvites], ['network-nearby-allow-invites', nearbyAllowInvites], ['network-nearby-share-approximate', nearbyShareApproximate],
      ['network-organizer-profile', organizerProfile], ['network-organizer-event-meta', organizerEventMeta], ['network-organizer-attendees', organizerAttendees],
      ['network-organizer-speakers', organizerSpeakers], ['network-organizer-exhibitors', organizerExhibitors], ['network-organizer-sponsors', organizerSponsors],
      ['network-organizer-announcements', organizerAnnouncements], ['network-organizer-selected-event', organizerSelectedEventId],
    ];
    accountEntries.forEach(([key, value]) => networkApi.storage.writePrivate(key, value, activeAccountId));
  }, [profile, settings, accountEmail, activeAccountId, localAccounts, isAuthenticated, verification, verificationQueue, posts, eventList, commentsByPost, companies, followedCompanies, savedPosts, likedPosts, reportedPosts, connectedPeople, followedAuthors, joinedEvents, campaigns, chatMessages, messageRequests, archivedConversations, blockedPeople, deletedConversations, reportedConversations, readConversations, activityItems, nearbyEnabled, nearbyLocation, nearbyRadius, nearbyInvites, nearbyAllowInvites, nearbyShareApproximate, acceptedConnections, incomingRequests, organizerProfile, organizerEventMeta, organizerAttendees, organizerSpeakers, organizerExhibitors, organizerSponsors, organizerAnnouncements, organizerSelectedEventId, eventTicketTiers, eventRegistrations, sharedEventMode]);

  const shellStyle = {
    '--accent': accentColor,
    '--accent-contrast': getAccentForeground(accentColor),
  } as CSSProperties;

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const isSearchShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (isSearchShortcut) {
        event.preventDefault();
        setModal(null);
        setMobileMenuOpen(false);
        setPage('discover');
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
        setAppearanceOpen(false);
        window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.global-search input')?.focus());
        return;
      }
      if (event.key === 'Escape') {
        if (modal) setModal(null);
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
        setAppearanceOpen(false);
        setMoreNavOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [modal, profileMenuOpen, notificationsOpen, appearanceOpen, mobileMenuOpen, moreNavOpen]);

  useEffect(() => {
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [modal]);

  const canViewPost = useMemo(() => (post: Post) => {
    const audience = post.audience || 'Public';
    if (audience === 'Public') return true;
    const isOwnPersonalPost = post.author === profile.name;
    const isOwnCompanyPost = companies.some((company) => company.ownerUserId === 'current-user' && company.name === post.author);
    if (isOwnPersonalPost || isOwnCompanyPost) return true;
    if (audience === 'Only me') return false;
    const author = people.find((person) => person.name === post.author);
    return Boolean(author && acceptedConnections.includes(author.id));
  }, [profile.name, companies, acceptedConnections]);

  const filteredPeople = useMemo(() => {
    const q = search.trim();
    let result = networkApi.members.search(people, q).data;
    if (discoveryFilter === 'Open to connect') result = result.filter((person) => /open|looking|available|interested/i.test(person.purpose));
    if (discoveryFilter === 'Technology') result = result.filter((person) => /technology|product|venture/i.test(person.industry));
    if (discoveryFilter === 'Most mutuals') result = [...result].sort((a, b) => b.mutual - a.mutual);
    return result;
  }, [search, discoveryFilter]);

  const discoverableCompanies = sharedCompanyMode ? companies.filter((company) => sharedCompanyIds.includes(company.id)) : companies;

  const visiblePosts = useMemo(() => {
    const items = posts.filter(canViewPost);
    if (feedSort === 'newest') return items;
    if (feedSort === 'popular') return [...items].sort((a, b) => (b.likes + b.comments * 2 + b.shares * 3) - (a.likes + a.comments * 2 + a.shares * 3));
    return [...items].sort((a, b) => ((b.views || 0) + b.likes * 2 + b.comments * 3 + b.shares * 2) - ((a.views || 0) + a.likes * 2 + a.comments * 3 + a.shares * 2));
  }, [posts, feedSort, canViewPost]);
  const homePosts = homeFeedTab === 'following' ? visiblePosts.filter((post) => followedAuthors.includes(post.author) || post.author === profile.name) : visiblePosts;

  const contentTopics = useMemo(() => {
    const unique = Array.from(new Set(posts.flatMap((post) => post.tags || []).map((tag) => tag.startsWith('#') ? tag : `#${tag}`)));
    return ['All topics', ...unique.slice(0, 12)];
  }, [posts]);

  const contentPosts = useMemo(() => {
    const query = contentSearch.trim().toLowerCase();
    let result = posts.filter(canViewPost);
    if (contentTab === 'following') result = result.filter((post) => followedAuthors.includes(post.author) || post.author === profile.name);
    if (contentTab === 'articles') result = result.filter((post) => post.contentType === 'Article');
    if (contentTab === 'videos') result = result.filter((post) => post.contentType === 'Video' || post.attachment?.type.startsWith('video/'));
    if (contentTopic !== 'All topics') result = result.filter((post) => (post.tags || []).some((tag) => tag.toLowerCase() === contentTopic.toLowerCase()));
    if (query) result = result.filter((post) => `${post.title || ''} ${post.content} ${post.author} ${post.role} ${post.company} ${(post.tags || []).join(' ')}`.toLowerCase().includes(query));
    if (contentTab === 'trending' || feedSort === 'popular') result = [...result].sort((a, b) => (b.likes + b.comments * 2 + b.shares * 3) - (a.likes + a.comments * 2 + a.shares * 3));
    else if (feedSort === 'relevant') result = [...result].sort((a, b) => (b.views || 0) - (a.views || 0));
    // The posts array is newest-first, so 'newest' preserves its source order.
    return result;
  }, [posts, contentTab, contentSearch, contentTopic, followedAuthors, profile.name, feedSort, canViewPost]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return eventList.filter((event) => {
      const isOwner = event.createdBy === profile.name || (sharedEventMode && (event as SharedEventRecord).viewerIsOwner === true);
      const isJoined = joinedEvents.includes(event.id) || eventRegistrations.some((registration) => registration.eventId === event.id && registration.attendeeAccountId === eventViewerAccountId && registration.status !== 'Cancelled');
      const eventStatus = organizerEventMeta.find((meta) => meta.eventId === event.id)?.status || (event as SharedEventRecord).status || 'Published';
      const discoverable = (eventStatus === 'Published' || isOwner || isJoined) && (!event.audience || event.audience === 'Public' || isOwner || isJoined);
      const matchesQuery = !q || `${event.title} ${event.category} ${event.location} ${event.host} ${event.format}`.toLowerCase().includes(q);
      return discoverable && matchesQuery;
    });
  }, [eventList, eventSearch, profile.name, joinedEvents, organizerEventMeta, sharedEventMode, eventRegistrations, eventViewerAccountId]);

  const filteredActivityItems = useMemo(() => {
    const query = activitySearch.trim().toLowerCase();
    return activityItems.filter((item) => {
      const matchesFilter = activityFilter === 'All' || (activityFilter === 'Unread' ? !item.read : item.category === activityFilter);
      const matchesSearch = !query || `${item.title} ${item.description} ${item.category} ${item.actor || ''}`.toLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activityItems, activityFilter, activitySearch]);
  const unreadActivityCount = activityItems.filter((item) => !item.read).length;
  const activityCounts = useMemo(() => ({
    All: activityItems.length,
    Unread: activityItems.filter((item) => !item.read).length,
    Connections: activityItems.filter((item) => item.category === 'Connections').length,
    Messages: activityItems.filter((item) => item.category === 'Messages').length,
    Events: activityItems.filter((item) => item.category === 'Events').length,
    Companies: activityItems.filter((item) => item.category === 'Companies').length,
    Content: activityItems.filter((item) => item.category === 'Content').length,
    Advertising: activityItems.filter((item) => item.category === 'Advertising').length,
    Account: activityItems.filter((item) => item.category === 'Account').length,
  }), [activityItems]);

  const showToast = (message: string) => setToast(message);
  const switchLocalAccount = (accountId: string) => {
    const account = localAccounts.find((item) => item.id === accountId);
    if (!account) { showToast('That local profile could not be found.'); return; }
    const currentLinkedId = localDataGateway.getText(`network-global-profile-id-${activeAccountId}`, '');
    const nextLinkedId = localDataGateway.getText(`network-global-profile-id-${accountId}`, '');
    if (hasSharedNetworkSession() && currentLinkedId !== nextLinkedId) {
      clearSharedNetworkSession();
      setSharedConnectionMembers([]); setSharedReceivedRequests([]); setSharedSentRequests([]); setSharedSuggestedMembers([]);
      setSharedSessionRevision((value) => value + 1);
    }
    const scoped = <T,>(key: string, fallback: T): T => readAccountJSON<T>(key, account.id, fallback);
    const nextProfile = scoped<ProfileData>('network-profile', account.profile);
    const nextSettings = scoped<UserSettings>('network-settings', account.settings || defaultSettings);
    const nextEmail = scoped<string>('network-account-email', account.email || '');

    // Switch the storage pointer before updating React state so subsequent reads target this identity.
    networkApi.session.setActiveAccountId(account.id);
    setActiveAccountId(account.id);
    setProfile(nextProfile);
    setProfileDraft(nextProfile);
    setSettings(nextSettings);
    setAccountEmail(nextEmail);
    setAuthEmailDraft(nextEmail);
    setVerification(scoped<VerificationRequest>('network-verification-request', defaultVerification));
    setFollowedCompanies(scoped<string[]>('network-followed-companies', []));
    setActivityItems(scoped<ActivityItem[]>('network-activity-items', []));
    setSavedPosts(scoped<string[]>('network-saved-posts', []));
    setLikedPosts(scoped<string[]>('network-liked-posts', []));
    setReportedPosts(scoped<string[]>('network-reported-posts', []));
    setConnectedPeople(scoped<string[]>('network-connections', []));
    setFollowedAuthors(scoped<string[]>('network-followed-authors', []));
    setJoinedEvents(scoped<string[]>('network-joined-events', []));
    setCampaigns(scoped<Campaign[]>('network-campaigns', []));
    setAcceptedConnections(scoped<string[]>('network-accepted-connections', []));
    setIncomingRequests(scoped<string[]>('network-incoming-requests', []));
    setChatMessages(scoped<Record<string, ChatMessage[]>>('network-chat-messages', {}));
    setMessageRequests(scoped<MessageRequest[]>('network-message-requests', []));
    setArchivedConversations(scoped<string[]>('network-archived-conversations', []));
    setBlockedPeople(scoped<string[]>('network-blocked-people', []));
    setDeletedConversations(scoped<string[]>('network-deleted-conversations', []));
    setReportedConversations(scoped<string[]>('network-reported-conversations', []));
    setReadConversations(scoped<string[]>('network-read-conversations', []));
    setNearbyEnabled(scoped<boolean>('network-nearby-enabled', false));
    setNearbyLocation(scoped<string>('network-nearby-location', nextProfile.location || 'Not specified'));
    setNearbyRadius(scoped<number>('network-nearby-radius', 10));
    setNearbyInvites(scoped<string[]>('network-nearby-invites', []));
    setNearbyAllowInvites(scoped<boolean>('network-nearby-allow-invites', true));
    setNearbyShareApproximate(scoped<boolean>('network-nearby-share-approximate', true));
    setOrganizerProfile(scoped<OrganizerProfile>('network-organizer-profile', { name: nextProfile.company && nextProfile.company !== 'Independent' ? nextProfile.company : `${nextProfile.name} Events`, email: nextEmail, website: '', about: 'Professional event experiences and networking communities.' }));
    setOrganizerEventMeta(scoped<OrganizerEventMeta[]>('network-organizer-event-meta', []));
    setOrganizerAttendees(scoped<OrganizerAttendee[]>('network-organizer-attendees', []));
    setOrganizerSpeakers(scoped<OrganizerSpeaker[]>('network-organizer-speakers', []));
    setOrganizerExhibitors(scoped<OrganizerExhibitor[]>('network-organizer-exhibitors', []));
    setOrganizerSponsors(scoped<OrganizerSponsor[]>('network-organizer-sponsors', []));
    setOrganizerAnnouncements(scoped<OrganizerAnnouncement[]>('network-organizer-announcements', []));
    setOrganizerSelectedEventId(scoped<string>('network-organizer-selected-event', ''));
    setPostAsCompanyId(null);
    setActiveConversation('c1');
    setMobileConversationOpen(false);
    setMessageTab('all');
    setIsAuthenticated(true);
    setProfileMenuOpen(false);
    setAuthView('signin');
    networkApi.session.setAuthenticated(true);
    setPage('home');
    showToast(`Switched to ${nextProfile.name}'s local workspace. Private activity is separated; public demo content remains shared in this browser.`);
  };

  const currentGlobalProfileId = () => localDataGateway.getText(`network-global-profile-id-${activeAccountId}`, '');

  const openGlobalAccountLink = (mode?: 'register' | 'login') => {
    const linkedUserId = currentGlobalProfileId();
    setGlobalAccountMode(mode || (linkedUserId || hasSharedNetworkSession() ? 'login' : 'register'));
    setGlobalAccountEmail(accountEmail || globalAccountEmail);
    setGlobalAccountPassword('');
    setModal('global-account');
  };

  const syncCurrentProfileToGlobalNetwork = async (profileToSync: ProfileData = profile) => {
    if (!hasSharedNetworkSession()) { openGlobalAccountLink(currentGlobalProfileId() ? 'login' : 'register'); return; }
    setGlobalAccountBusy(true);
    try {
      const identity = await sharedBusinessRequest<{ user: { id: string } }>('/v1/auth/me');
      await updateSharedNetworkProfile({
        name: profileToSync.name, headline: profileToSync.role, company: profileToSync.company,
        location: profileToSync.location, industry: profileToSync.industry, about: profileToSync.about,
        website: profileToSync.website,
        visibility: settings.profileVisibility === 'Public' ? 'public' : 'connections',
        showInDiscovery: settings.showInDiscovery,
      });
      localDataGateway.setText(`network-global-profile-id-${activeAccountId}`, identity.user.id);
      setSharedSessionRevision((value) => value + 1);
      if (page === 'network') await refreshSharedConnectionData();
      showToast('Your profile is updated in the global NETWORK directory.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not sync your global profile.');
    } finally {
      setGlobalAccountBusy(false);
    }
  };

  const linkCurrentProfileToGlobalNetwork = async () => {
    const email = globalAccountEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Enter a valid email address.'); return; }
    if (globalAccountPassword.length < 10) { showToast('Use a password with at least 10 characters.'); return; }
    setGlobalAccountBusy(true);
    try {
      const auth = await authenticateNetworkAccount(globalAccountMode, {
        ...(globalAccountMode === 'register' ? { name: profile.name } : {}),
        email,
        password: globalAccountPassword,
        headline: profile.role,
        company: profile.company,
        location: profile.location,
        industry: profile.industry,
      });
      const visibility = settings.profileVisibility === 'Public' ? 'public' : 'connections';
      await updateSharedNetworkProfile({
        name: profile.name,
        headline: profile.role,
        company: profile.company,
        location: profile.location,
        industry: profile.industry,
        about: profile.about,
        website: profile.website,
        visibility,
        showInDiscovery: settings.showInDiscovery,
      });
      localDataGateway.setText(`network-global-profile-id-${activeAccountId}`, auth.user.id);
      setSharedSessionRevision((value) => value + 1);
      setAccountEmail(email);
      setGlobalAccountPassword('');
      setModal(null);
      showToast(globalAccountMode === 'register' ? 'Your existing profile is now searchable across the NETWORK directory.' : 'Your global NETWORK account is connected to this profile.');
      const requestedMemberId = pendingConnectionTarget;
      setPendingConnectionTarget(null);
      if (requestedMemberId) {
        try {
          await sendSharedConnectionRequest(requestedMemberId);
          await refreshSharedConnectionData();
          showToast('Connection request sent. The recipient will see it in My Network → Received.');
        } catch (requestError) {
          showToast(requestError instanceof Error ? `Profile connected, but the request could not be sent: ${requestError.message}` : 'Profile connected, but the request could not be sent.');
        }
      }
      // Refresh the active search immediately if the member is on Discover.
      if (page === 'discover') {
        const result = await searchSharedDirectory(search.trim(), search.trim() ? 15 : 8);
        setDirectorySearchResults(result);
        setDirectorySearchStatus('ready');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not connect this profile to the global network.';
      if (/already exists|EMAIL_EXISTS/i.test(message) && globalAccountMode === 'register') {
        showToast('This email already has a NETWORK account. Choose “I already have an account” and sign in.');
      } else {
        showToast(message);
      }
    } finally {
      setGlobalAccountBusy(false);
    }
  };

  const createLocalAccount = async () => {
    const name = signupNameDraft.trim();
    const email = signupEmailDraft.trim().toLowerCase();
    if (!name || !email) { showToast('Add your name and email to create your NETWORK account.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Enter a valid email address.'); return; }
    if (signupPasswordDraft.length < 10) { showToast('Use a password with at least 10 characters.'); return; }
    setAuthBusy(true);
    try {
      // Registration creates the login identity and searchable professional
      // profile in one server transaction. There is no second registration.
      const auth = await authenticateNetworkAccount('register', {
        name,
        email,
        password: signupPasswordDraft,
        headline: signupRoleDraft.trim() || 'Professional',
        company: signupCompanyDraft.trim() || 'Independent',
        location: signupLocationDraft.trim() || 'Not specified',
        industry: 'Business',
      });
      const now = new Date().toISOString();
      const accountId = `network-${auth.user.id}`;
      // Preserve the existing browser profile's presentation and professional
      // details when a demo identity is converted into its first real account.
      const existingProfile = readStored<ProfileData>('network-profile', profile);
      const initialProfile: ProfileData = {
        ...existingProfile,
        name,
        role: signupRoleDraft.trim() || existingProfile.role || 'Professional',
        company: signupCompanyDraft.trim() || existingProfile.company || 'Independent',
        location: signupLocationDraft.trim() || existingProfile.location || 'Not specified',
        initials: initialsFromName(name),
        about: existingProfile.about || 'Add a short professional introduction to help people understand your work and networking interests.',
        website: existingProfile.website || '',
      };
      const savedRemoteProfile = await updateSharedNetworkProfile({
        name, headline: initialProfile.role, company: initialProfile.company, location: initialProfile.location,
        industry: initialProfile.industry, about: initialProfile.about, website: initialProfile.website,
        visibility: 'public', showInDiscovery: true,
      });
      const nextProfile: ProfileData = profileFromNetworkAccount(savedRemoteProfile, initialProfile);
      const nextAccount: LocalDemoAccount = { id: accountId, email, profile: nextProfile, settings: defaultSettings, createdAt: auth.user.createdAt || now, lastActiveAt: now };
      initialiseAccountWorkspace(accountId, {
        'network-profile': nextProfile, 'network-settings': defaultSettings, 'network-account-email': email,
        'network-verification-request': defaultVerification, 'network-followed-companies': [], 'network-activity-items': [],
        'network-saved-posts': [], 'network-liked-posts': [], 'network-reported-posts': [], 'network-connections': [],
        'network-followed-authors': [], 'network-joined-events': [], 'network-campaigns': [], 'network-accepted-connections': [],
        'network-incoming-requests': [], 'network-chat-messages': {}, 'network-message-requests': [], 'network-archived-conversations': [],
        'network-blocked-people': [], 'network-deleted-conversations': [], 'network-reported-conversations': [], 'network-read-conversations': [],
        'network-nearby-enabled': false, 'network-nearby-location': nextProfile.location, 'network-nearby-radius': 10,
        'network-nearby-invites': [], 'network-nearby-allow-invites': true, 'network-nearby-share-approximate': true,
        'network-organizer-profile': { name: `${nextProfile.name} Events`, email, website: '', about: 'Professional event experiences and networking communities.' },
        'network-organizer-event-meta': [], 'network-organizer-attendees': [], 'network-organizer-speakers': [],
        'network-organizer-exhibitors': [], 'network-organizer-sponsors': [], 'network-organizer-announcements': [], 'network-organizer-selected-event': '',
      });
      networkApi.session.setActiveAccountId(accountId);
      localDataGateway.setText(`network-global-profile-id-${accountId}`, auth.user.id);
      setLocalAccounts((current) => [...current.filter((item) => item.email.toLowerCase() !== email), nextAccount]);
      setActiveAccountId(accountId);
      setAccountEmail(email);
      setProfile(nextProfile); setProfileDraft(nextProfile); setSettings(defaultSettings); setVerification(defaultVerification);
      setFollowedCompanies([]); setActivityItems([]); setSavedPosts([]); setLikedPosts([]); setReportedPosts([]);
      setConnectedPeople([]); setFollowedAuthors([]); setJoinedEvents([]); setCampaigns([]);
      setAcceptedConnections([]); setIncomingRequests([]); setChatMessages({}); setMessageRequests([]);
      setArchivedConversations([]); setBlockedPeople([]); setDeletedConversations([]); setReportedConversations([]); setReadConversations([]);
      setNearbyEnabled(false); setNearbyLocation(nextProfile.location); setNearbyRadius(10); setNearbyInvites([]); setNearbyAllowInvites(true); setNearbyShareApproximate(true);
      setOrganizerProfile({ name: `${nextProfile.name} Events`, email, website: '', about: 'Professional event experiences and networking communities.' });
      setOrganizerEventMeta([]); setOrganizerAttendees([]); setOrganizerSpeakers([]); setOrganizerExhibitors([]); setOrganizerSponsors([]); setOrganizerAnnouncements([]); setOrganizerSelectedEventId('');
      setPostAsCompanyId(null); setActiveConversation('c1'); setMobileConversationOpen(false); setMessageTab('all');
      setAuthEmailDraft(email); setAuthPasswordDraft(''); setSignupPasswordDraft('');
      setIsAuthenticated(true); setAuthView('signin'); networkApi.session.setAuthenticated(true);
      setSharedSessionRevision((value) => value + 1);
      setPage('home');
      showToast('Your NETWORK account is ready. Your profile is searchable across the platform.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not create your NETWORK account.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signInToLocalAccount = async (emailInput: string, passwordInput: string) => {
    const email = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Enter a valid email address.'); return; }
    if (passwordInput.length < 10) { showToast('Enter your NETWORK password.'); return; }
    setAuthBusy(true);
    try {
      const savedLocal = localAccounts.find((item) => item.email && item.email.toLowerCase() === email);
      if (savedLocal && savedLocal.id !== activeAccountId) switchLocalAccount(savedLocal.id);
      const auth = await authenticateNetworkAccount('login', { email, password: passwordInput });
      const fallback = savedLocal?.profile || defaultProfile;
      const nextProfile = profileFromNetworkAccount(auth.profile, fallback);
      const accountId = savedLocal?.id || `network-${auth.user.id}`;
      const now = new Date().toISOString();
      const account: LocalDemoAccount = { id: accountId, email, profile: nextProfile, settings: savedLocal?.settings || defaultSettings, createdAt: savedLocal?.createdAt || auth.user.createdAt || now, lastActiveAt: now };
      if (!savedLocal) {
        initialiseAccountWorkspace(accountId, {
          'network-profile': nextProfile, 'network-settings': defaultSettings, 'network-account-email': email,
          'network-verification-request': defaultVerification, 'network-followed-companies': [], 'network-activity-items': [],
          'network-saved-posts': [], 'network-liked-posts': [], 'network-reported-posts': [], 'network-connections': [],
          'network-followed-authors': [], 'network-joined-events': [], 'network-campaigns': [], 'network-accepted-connections': [],
          'network-incoming-requests': [], 'network-chat-messages': {}, 'network-message-requests': [], 'network-archived-conversations': [],
          'network-blocked-people': [], 'network-deleted-conversations': [], 'network-reported-conversations': [], 'network-read-conversations': [],
          'network-nearby-enabled': false, 'network-nearby-location': nextProfile.location, 'network-nearby-radius': 10,
          'network-nearby-invites': [], 'network-nearby-allow-invites': true, 'network-nearby-share-approximate': true,
          'network-organizer-profile': { name: `${nextProfile.name} Events`, email, website: '', about: 'Professional event experiences and networking communities.' },
          'network-organizer-event-meta': [], 'network-organizer-attendees': [], 'network-organizer-speakers': [],
          'network-organizer-exhibitors': [], 'network-organizer-sponsors': [], 'network-organizer-announcements': [], 'network-organizer-selected-event': '',
        });
        networkApi.session.setActiveAccountId(accountId);
        setActiveAccountId(accountId);
        setSettings(defaultSettings); setVerification(defaultVerification);
        setFollowedCompanies([]); setActivityItems([]); setSavedPosts([]); setLikedPosts([]); setReportedPosts([]);
        setConnectedPeople([]); setFollowedAuthors([]); setJoinedEvents([]); setCampaigns([]);
        setAcceptedConnections([]); setIncomingRequests([]); setChatMessages({}); setMessageRequests([]);
        setArchivedConversations([]); setBlockedPeople([]); setDeletedConversations([]); setReportedConversations([]); setReadConversations([]);
        setNearbyEnabled(false); setNearbyLocation(nextProfile.location); setNearbyRadius(10); setNearbyInvites([]); setNearbyAllowInvites(true); setNearbyShareApproximate(true);
        setOrganizerProfile({ name: `${nextProfile.name} Events`, email, website: '', about: 'Professional event experiences and networking communities.' });
        setOrganizerEventMeta([]); setOrganizerAttendees([]); setOrganizerSpeakers([]); setOrganizerExhibitors([]); setOrganizerSponsors([]); setOrganizerAnnouncements([]); setOrganizerSelectedEventId('');
        setPostAsCompanyId(null); setActiveConversation('c1'); setMobileConversationOpen(false); setMessageTab('all');
      }
      localDataGateway.setText(`network-global-profile-id-${accountId}`, auth.user.id);
      setLocalAccounts((current) => [...current.filter((item) => item.id !== accountId), account]);
      setActiveAccountId(accountId); networkApi.session.setActiveAccountId(accountId);
      setProfile(nextProfile); setProfileDraft(nextProfile); setAccountEmail(email); setAuthEmailDraft(email);
      setAuthPasswordDraft(''); setSignupPasswordDraft(''); setIsAuthenticated(true); setAuthView('signin');
      networkApi.session.setAuthenticated(true); setSharedSessionRevision((value) => value + 1); setPage('home');
      showToast('Signed in. Your existing NETWORK profile and business identity are ready.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not sign in to NETWORK.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signOutLocalAccount = () => {
    void signOutNetworkAccount().catch(() => clearSharedNetworkSession());
    clearSharedNetworkSession();
    setSharedConnectionMembers([]); setSharedReceivedRequests([]); setSharedSentRequests([]); setSharedSuggestedMembers([]);
    setSharedSessionRevision((value) => value + 1);
    networkApi.session.setAuthenticated(false);
    setIsAuthenticated(false);
    setAuthView('signin');
    setAuthEmailDraft(accountEmail);
    setProfileMenuOpen(false);
    setAppearanceOpen(false);
    setNotificationsOpen(false);
    setMobileMenuOpen(false);
    setModal(null);
  };

  const removeLocalIdentity = (accountId: string) => {
    const account = localAccounts.find((item) => item.id === accountId);
    if (!account) return;
    const confirmed = window.confirm(`Remove the saved local identity for ${account.profile.name}? This removes it from this browser's profile switcher. It does not erase shared demo posts, messages, events or other app data.`);
    if (!confirmed) return;
    const remaining = localAccounts.filter((item) => item.id !== accountId);
    removeAccountWorkspace(accountId);
    setLocalAccounts(remaining);
    if (accountId === activeAccountId) {
      if (remaining.length) switchLocalAccount(remaining[0].id);
      else {
        setIsAuthenticated(false);
        networkApi.session.setAuthenticated(false);
        setAccountEmail('');
        setAuthEmailDraft('');
        setProfile(defaultProfile);
        setProfileDraft(defaultProfile);
        setActiveAccountId('local-primary');
        setAuthView('signin');
      }
    }
    showToast('Local identity removed from this browser.');
  };

  const saveAccountEmail = () => {
    const email = accountEmail.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Enter a valid email address.'); return; }
    if (localAccounts.some((item) => item.id !== activeAccountId && email && item.email.toLowerCase() === email)) { showToast('Another local profile already uses this email.'); return; }
    setAccountEmail(email);
    setAuthEmailDraft(email);
    setLocalAccounts((current) => current.map((item) => item.id === activeAccountId ? { ...item, email, lastActiveAt: new Date().toISOString() } : item));
    showToast('Account contact email saved on this device. Email ownership has not been verified.');
  };

  const addActivity = (category: ActivityCategory, title: string, description: string, targetPage: PageKey, actor?: string) => {
    const preference: Record<ActivityCategory, keyof UserSettings> = {
      Connections: 'inAppConnections', Messages: 'inAppMessages', Events: 'inAppEvents', Companies: 'inAppCompanies',
      Content: 'inAppContent', Advertising: 'inAppAdvertising', Account: 'inAppAccount',
    };
    if (settings[preference[category]] === false) return;
    const item: ActivityItem = { id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, category, title, description, createdAt: new Date().toISOString(), read: false, targetPage, source: 'local', actor };
    setActivityItems(networkApi.resources.activity.create(item, activityItems, activeAccountId).data);
  };
  const markActivityRead = (id: string, read = true) => setActivityItems(networkApi.resources.activity.markRead(id, read, activityItems, activeAccountId).data);
  const markAllActivityRead = () => setActivityItems(networkApi.resources.activity.markAllRead(activityItems, activeAccountId).data);
  const clearReadActivity = () => setActivityItems(networkApi.resources.activity.clearRead(activityItems, activeAccountId).data);
  const formatActivityTime = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date unavailable';
    const diff = Math.max(0, Date.now() - date.getTime());
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString('en', { day: 'numeric', month: 'short' });
  };
  const activityIcon = (category: ActivityCategory) => {
    if (category === 'Connections') return <Users size={17}/>;
    if (category === 'Messages') return <MessageCircle size={17}/>;
    if (category === 'Events') return <CalendarDays size={17}/>;
    if (category === 'Companies') return <Building2 size={17}/>;
    if (category === 'Content') return <Newspaper size={17}/>;
    if (category === 'Advertising') return <Megaphone size={17}/>;
    return <ShieldCheck size={17}/>;
  };
  const canPromotePost = (post: Post) => (post.audience ?? 'Public') === 'Public' && (
    post.author === profile.name || companies.some((company) => company.ownerUserId === 'current-user' && company.name === post.author)
  );
  const openCampaignWizard = (post?: Post | null) => {
    const eligiblePosts = posts.filter(canPromotePost);
    if (post && !canPromotePost(post)) {
      showToast('You can promote only your own public posts or public posts from an organisation you manage.');
      return;
    }
    const chosenPost = post || eligiblePosts[0] || null;
    if (!chosenPost) {
      setPostDraft('');
      setPostTitle('');
      setPostType('Post');
      setPostAttachment(undefined);
      setPostLinkDraft('');
      setShowPostLink(false);
      setPostAudience('Public');
      setPostAsCompanyId(null);
      setModal('compose');
      showToast('Publish a public post first. You can promote it as soon as it appears in your feed.');
      return;
    }
    setSelectedPost(chosenPost);
    setCampaignWizardStep(1);
    setCampaignNameDraft(chosenPost ? `Promote: ${(chosenPost.title || chosenPost.content).slice(0, 48)}` : '');
    setCampaignObjective('Awareness');
    setCampaignAudience('Technology professionals');
    setCampaignLocation('United Arab Emirates');
    setCampaignIndustry('Technology');
    setCampaignRole('All professional roles');
    setCampaignLanguage('Any language');
    setCampaignPlacements(['Professional feed', 'Industry feed']);
    setCampaignBudget(75);
    setCampaignDays(7);
    setCampaignStartDate(toLocalDateInput());
    setCampaignDestinationUrl(chosenPost?.linkUrl || '');
    setCampaignCallToAction('Learn more');
    setModal('promote');
  };
  const openPromote = (post: Post) => openCampaignWizard(post);
  const createPost = () => {
    const link = postLinkDraft.trim();
    const normalizedLink = link ? (/^https?:\/\//i.test(link) ? link : `https://${link}`) : '';
    if (!postDraft.trim() && !postAttachment && !normalizedLink) {
      showToast('Write something, attach media or add a link before publishing.');
      return;
    }
    if (postType === 'Article' && !postTitle.trim()) { showToast('Add a headline for your article.'); return; }
    if (normalizedLink) {
      try { const parsed = new URL(normalizedLink); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol'); } catch { showToast('Enter a valid web link, such as https://example.com.'); return; }
    }
    const postingCompany = postAsCompanyId ? companies.find((company) => company.id === postAsCompanyId) : undefined;
    const newPost: Post = {
      id: `post-${Date.now()}`, author: postingCompany?.name || profile.name, role: postingCompany ? 'Company update' : profile.role, company: postingCompany?.name || profile.company,
      initials: postingCompany ? initialsFromName(postingCompany.name) : profile.initials, tone: postingCompany ? 'mint' : profile.tone, time: 'Just now', content: postDraft.trim(),
      tags: Array.from(new Set((postDraft.match(/#[A-Za-z0-9_]+/g) || []).map((tag) => tag.toLowerCase()))), likes: 0, comments: 0, shares: 0, attachment: postAttachment,
      linkUrl: normalizedLink || undefined, audience: postAudience, contentType: postType as Post['contentType'], title: postType === 'Article' ? postTitle.trim() : undefined, views: 0,
    };
    setPosts(networkApi.resources.posts.create(newPost, posts).data);
    addActivity('Content', 'Your content has been published', `${postingCompany?.name || profile.name} published a ${postType.toLowerCase()} to ${postAudience.toLowerCase()} audience.`, 'content');
    setPostDraft('');
    setPostTitle('');
    setPostAttachment(undefined);
    setPostLinkDraft('');
    setShowPostLink(false);
    setPostAudience('Public');
    setPostType('Post');
    setPostAsCompanyId(null);
    setModal(null);
    showToast(postingCompany ? `Update published as ${postingCompany.name} in this local demo.` : 'Your post has been published to the local feed.');
  };
  const handlePostMedia = (file?: File) => {
    if (!file) return;
    const maxBytes = 1.5 * 1024 * 1024;
    if ((postType === 'Photo' && !file.type.startsWith('image/')) || (postType === 'Video' && !file.type.startsWith('video/')) || (!file.type.startsWith('image/') && !file.type.startsWith('video/'))) {
      showToast(postType === 'Photo' ? 'Choose an image file.' : postType === 'Video' ? 'Choose a video file.' : 'Choose an image or video file.');
      return;
    }
    if (file.size > maxBytes) {
      showToast('For this local prototype, choose a file up to 1.5 MB. Cloud media storage will be added with the backend.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPostAttachment({ name: file.name, type: file.type, dataUrl: reader.result, size: file.size });
    };
    reader.onerror = () => showToast('This file could not be read. Please try another file.');
    reader.readAsDataURL(file);
  };
  const handleProfileImageUpload = (file: File | undefined, target: 'avatarUrl' | 'coverUrl') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Choose an image file.'); return; }
    const maxBytes = target === 'avatarUrl' ? 450 * 1024 : 900 * 1024;
    if (file.size > maxBytes) { showToast(`Choose an image under ${target === 'avatarUrl' ? '450 KB' : '900 KB'} for this local prototype.`); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setProfileDraft((current) => ({ ...current, [target]: reader.result as string, ...(target === 'coverUrl' ? { coverTheme: 'custom' } : {}) }));
    };
    reader.onerror = () => showToast('This image could not be read. Please try another file.');
    reader.readAsDataURL(file);
  };

  const shareProfileSummary = async () => {
    const summary = [profile.name, profile.role, profile.company, profile.location, profile.about, profile.website].filter(Boolean).join(' · ');
    try {
      if (navigator.share) { await navigator.share({ title: `${profile.name} | Professional profile`, text: summary }); showToast('Profile shared.'); }
      else { await navigator.clipboard.writeText(summary); showToast('Profile summary copied to your clipboard.'); }
    } catch (error) { if (error instanceof Error && error.name === 'AbortError') return; showToast('Sharing is unavailable in this browser.'); }
  };

  const downloadBusinessCard = () => {
    const escapeVCard = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const lines = [
      'BEGIN:VCARD', 'VERSION:3.0', `FN:${escapeVCard(profile.name)}`,
      `TITLE:${escapeVCard(profile.role)}`, `ORG:${escapeVCard(profile.company)}`,
      `ADR;TYPE=WORK:;;${escapeVCard(profile.location)}`, `NOTE:${escapeVCard(profile.about)}`,
      ...(profile.website ? [`URL:${profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}`] : []),
      'END:VCARD',
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `${profile.name.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'network'}-contact.vcf`; link.click(); URL.revokeObjectURL(url);
    showToast('Digital business card downloaded.');
  };

  const submitVerificationRequest = () => {
    if (!verificationDraft.organisation.trim() || !verificationDraft.workEmail.trim()) { showToast('Add your organisation and professional email to continue.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verificationDraft.workEmail.trim())) { showToast('Enter a valid professional email address.'); return; }
    const base: VerificationRequest = { ...verificationDraft, requesterName: profile.name, requesterRole: profile.role, submittedAt: new Date().toISOString(), reference: `VER-${Date.now().toString().slice(-7)}`, id: `ver-${Date.now()}` };
    const autoCheck = runVerificationPreflight(base);
    const request: VerificationRequest = {
      ...base,
      autoCheck,
      status: autoCheck.passed ? 'awaiting_code' : 'pending_review',
      demoCode: autoCheck.passed ? DEMO_VERIFICATION_CODE : undefined,
      emailCodeVerified: false,
      reviewNote: autoCheck.passed ? 'Automated checks passed. Confirm control of the work email to complete this local demonstration.' : autoCheck.reasons.join(' '),
    };
    setVerification(networkApi.resources.verification.saveCurrent(request, activeAccountId).data);
    addActivity('Account', 'Professional verification request submitted', `Your ${request.category.toLowerCase()} request is ${autoCheck.passed ? 'awaiting email confirmation' : 'pending review'}.`, 'profile', request.organisation);
    setVerificationDraft(request);
    setVerificationCodeDraft('');
    setVerificationQueue(networkApi.resources.verification.upsertQueue(request, verificationQueue).data);
    if (autoCheck.passed) {
      showToast('Automated checks passed. Complete the local demo email-code step. No email is sent in this prototype.');
    } else {
      showToast('The request was routed to the admin review queue because one or more checks need evidence.');
    }
  };

  const completeDemoEmailVerification = () => {
    if (!verification.demoCode || verificationCodeDraft.trim() !== verification.demoCode) { showToast('That code does not match. Check the demo code shown below.'); return; }
    const updated: VerificationRequest = { ...verification, status: 'auto_verified_demo', emailCodeVerified: true, reviewNote: 'Automated domain checks and the local demo email-code step passed. This is a prototype result, not a live verification.' };
    setVerification(networkApi.resources.verification.saveCurrent(updated, activeAccountId).data);
    setVerificationQueue(networkApi.resources.verification.replaceQueueItem(updated, verificationQueue).data);
    setVerificationDraft(updated);
    showToast('Demo auto-check completed. A real verified badge requires live email delivery and trusted evidence checks.');
  };

  const updateVerificationDecision = (request: VerificationRequest, status: VerificationStatus, note: string) => {
    const updated: VerificationRequest = { ...request, status, reviewNote: note.trim() || (status === 'verified' ? 'Approved by administrator.' : status === 'rejected' ? 'Request declined by administrator.' : status === 'needs_info' ? 'Additional information requested.' : 'Verification status updated.'), reviewedAt: new Date().toISOString(), reviewedBy: 'Demo Super Admin' };
    setVerificationQueue(networkApi.resources.verification.replaceQueueItem(updated, verificationQueue).data);
    if (verification.reference && verification.reference === request.reference) setVerification(networkApi.resources.verification.saveCurrent(updated, activeAccountId).data);
    addActivity('Account', `Verification ${status === 'verified' ? 'approved' : status === 'rejected' ? 'rejected' : status === 'needs_info' ? 'needs more information' : 'status updated'}`, `${request.category} · ${request.organisation}`, 'profile');
    setAdminNoteDraft('');
    showToast(status === 'verified' ? 'Request approved in the local admin demo.' : status === 'rejected' ? 'Request rejected in the local admin demo.' : status === 'needs_info' ? 'More information requested in the local admin demo.' : 'Verification suspended in the local admin demo.');
  };

  const exportMyData = () => {
    const data = localDataGateway.createBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `network-backup-${toLocalDateInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    localDataGateway.markBackupExported();
    forceStorageRefresh();
    showToast(`Backup exported with ${Object.keys(data.entries).length} local records.`);
  };

  const importMyData = async (file?: File) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { showToast('Backup file exceeds the 25 MB import limit.'); return; }
    try {
      const raw = await file.text();
      const parsed: unknown = JSON.parse(raw);
      const validation = localDataGateway.validateBackup(parsed);
      if (!validation.valid) {
        showToast(validation.reason);
        return;
      }
      const confirmed = window.confirm(`Restore ${validation.entryCount} records from this backup? Current local app data will be replaced. This cannot be undone unless you export a backup first.`);
      if (!confirmed) return;
      const result = localDataGateway.restoreBackup(validation.bundle);
      forceStorageRefresh();
      showToast(result.mode === 'memory-fallback' ? `Restored ${result.restored} records in temporary memory. Browser storage is unavailable, so export the backup before closing this tab.` : `Restored ${result.restored} records. Reloading the app now.`);
      window.setTimeout(() => window.location.reload(), 350);
    } catch (error) {
      showToast(error instanceof Error ? `Backup import failed: ${error.message}` : 'Backup import failed. Check the selected JSON file.');
    } finally {
      if (importBackupInputRef.current) importBackupInputRef.current.value = '';
    }
  };


  const clearLocalDemoData = () => {
    const confirmed = window.confirm('Clear all Global Networking App demo data saved in this browser? This resets the local profile, settings, connections, posts, events, company pages, campaigns and messages. This cannot be undone unless you export a backup first.');
    if (!confirmed) return;
    localDataGateway.clearAppData();
    window.location.reload();
  };

  const isCompanyOwner = (company: CompanyProfile) => company.ownerUserId === 'current-user' || company.viewerIsOwner === true;
  const openCompany = (companyId: string) => { setSelectedCompanyId(companyId); setCompanySection('overview'); navigate('companies'); };
  const openSearchPerson = (person: Person, sharedMember = false) => {
    setSelectedPerson(person);
    setSelectedSharedMemberId(sharedMember ? person.id : null);
    setModal('person');
  };
  const refreshSharedConnectionData = async () => {
    if (!hasSharedNetworkSession()) {
      setSharedConnectionMembers([]);
      setSharedReceivedRequests([]);
      setSharedSentRequests([]);
      setSharedSuggestedMembers([]);
      setSharedConnectionError('');
      return;
    }
    setSharedConnectionLoading(true);
    try {
      const snapshot = await loadSharedConnectionSnapshot();
      setSharedConnectionMembers(snapshot.connections);
      setSharedReceivedRequests(snapshot.received);
      setSharedSentRequests(snapshot.sent);
      setSharedSuggestedMembers(snapshot.suggestions);
      setSharedConnectionError('');
      return snapshot;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load shared connection requests.';
      setSharedConnectionError(message);
      throw error;
    } finally {
      setSharedConnectionLoading(false);
    }
  };

  useEffect(() => {
    if (page !== 'network') return;
    if (!hasSharedNetworkSession()) {
      setSharedConnectionMembers([]);
      setSharedReceivedRequests([]);
      setSharedSentRequests([]);
      setSharedSuggestedMembers([]);
      setSharedConnectionError('');
      return;
    }
    let active = true;
    setSharedConnectionLoading(true);
    const load = () => loadSharedConnectionSnapshot()
      .then((snapshot) => {
        if (!active) return;
        setSharedConnectionMembers(snapshot.connections);
        setSharedReceivedRequests(snapshot.received);
        setSharedSentRequests(snapshot.sent);
        setSharedSuggestedMembers(snapshot.suggestions);
        setSharedConnectionError('');
      })
      .catch((error) => {
        if (!active) return;
        setSharedConnectionError(error instanceof Error ? error.message : 'Could not load shared connection requests.');
      })
      .finally(() => { if (active) setSharedConnectionLoading(false); });
    void load();
    const poll = window.setInterval(() => { void load(); }, 5000);
    return () => { active = false; window.clearInterval(poll); };
  }, [page, sharedSessionRevision]);

  const connectSharedSearchPerson = async (memberId: string) => {
    await toggleConnect(memberId);
  };
  const openSearchCompany = (company: CompanyProfile) => {
    setCompanies((current) => current.some((item) => item.id === company.id) ? current : [company, ...current]);
    setSelectedCompanyId(company.id);
    setCompanySection('overview');
    navigate('companies');
  };
  const openCompanyCreate = () => { setCompanyDraft({ ...defaultCompanyForm, headquarters: profile.location, contactEmail: '', website: '' }); setCompanyEditingId(null); setModal('company-create'); };
  const openCompanyEdit = (company: CompanyProfile) => {
    setCompanyDraft({ name: company.name, tagline: company.tagline, industry: company.industry, companyType: company.companyType, size: company.size, headquarters: company.headquarters, website: company.website, contactEmail: company.contactEmail, about: company.about, servicesText: company.services.join(', '), founded: company.founded, logoUrl: company.logoUrl, coverUrl: company.coverUrl });
    setCompanyEditingId(company.id); setModal('company-edit');
  };
  const saveCompany = async () => {
    if (!companyDraft.name.trim() || !companyDraft.industry.trim() || !companyDraft.headquarters.trim() || !companyDraft.about.trim()) { showToast('Add the organisation name, industry, headquarters and description.'); return; }
    const normaliseUrl = (value: string) => value.trim() ? (/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`) : '';
    const website = normaliseUrl(companyDraft.website);
    if (website) { try { const parsed = new URL(website); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid'); } catch { showToast('Enter a valid company website URL.'); return; } }
    if (companyDraft.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(companyDraft.contactEmail.trim())) { showToast('Enter a valid company contact email.'); return; }
    const { servicesText, ...companyFields } = companyDraft;
    const payload = { ...companyFields, website, services: servicesText.split(',').map((item) => item.trim()).filter(Boolean) };
    if (sharedCompanyMode) {
      try {
        if (companyEditingId && sharedCompanyIds.includes(companyEditingId)) {
          await sharedBusinessRequest(`/v1/companies/${companyEditingId}`, { method: 'PATCH', body: payload });
          await refreshSharedCompanyData();
          setSelectedCompanyId(companyEditingId);
          showToast('Company page updated on the shared network.');
        } else if (!companyEditingId) {
          const result = await sharedBusinessRequest<{ company: CompanyProfile }>('/v1/companies', { method: 'POST', body: payload });
          await refreshSharedCompanyData();
          setSelectedCompanyId(result.company.id);
          setCompanySection('overview');
          setProfile((current) => ({ ...current, company: result.company.name }));
          await sharedBusinessRequest('/v1/members/me', { method: 'PATCH', body: { company: result.company.name } });
          addActivity('Companies', 'Organisation page created', `${result.company.name} is now on the shared company network.`, 'companies', result.company.name);
          showToast('Organisation created and shared with the network.');
        } else {
          showToast('This sample company is read-only. Create your own company page to manage it.');
          return;
        }
        setModal(null);
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not save company page.'); }
      return;
    }
    if (companyEditingId) {
      setCompanies(networkApi.resources.companies.update(companyEditingId, payload, companies).data);
      showToast('Organisation profile updated on this device.');
      setSelectedCompanyId(companyEditingId);
    } else {
      const duplicate = companies.some((company) => company.name.trim().toLowerCase() === companyDraft.name.trim().toLowerCase());
      if (duplicate) { showToast('An organisation with this name is already in the directory.'); return; }
      const created: CompanyProfile = { id: `co-${Date.now()}`, ...companyFields, website, services: payload.services, verificationStatus: 'not_requested', followers: 0, ownerUserId: 'current-user', createdAt: new Date().toISOString(), team: [{ id: `team-${Date.now()}`, name: profile.name, title: profile.role || 'Owner', email: '', role: 'Owner', initials: profile.initials, tone: profile.tone, status: 'active' }] };
      setCompanies(networkApi.resources.companies.create(created, companies).data);
      addActivity('Companies', 'Organisation page created', `${created.name} is now in your company directory.`, 'companies', created.name);
      setProfile((current) => ({ ...current, company: created.name }));
      setSelectedCompanyId(created.id);
      setCompanySection('overview');
      showToast('Your organisation page has been created and linked to your personal profile.');
    }
    setModal(null);
  };
  const toggleFollowCompany = async (companyId: string) => {
    const following = followedCompanies.includes(companyId);
    if (sharedCompanyMode && sharedCompanyIds.includes(companyId)) {
      try {
        await sharedBusinessRequest(`/v1/companies/${companyId}/follow`, { method: following ? 'DELETE' : 'POST' });
        await refreshSharedCompanyData();
        const company = companies.find((item) => item.id === companyId);
        if (!following && company) addActivity('Companies', 'You are following an organisation', `You will see updates from ${company.name}.`, 'companies', company.name);
        showToast(following ? 'Organisation unfollowed.' : 'You are now following this organisation.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not update company follow.'); }
      return;
    }
    const followResult = networkApi.resources.companies.toggleFollow(companyId, followedCompanies, companies, activeAccountId);
    setFollowedCompanies(followResult.followedIds);
    setCompanies(followResult.companies);
    const company = companies.find((item) => item.id === companyId);
    if (!following && company) addActivity('Companies', 'You are following an organisation', `You will see updates from ${company.name}.`, 'companies', company.name);
    showToast(following ? 'Organisation unfollowed.' : 'You are now following this organisation.');
  };
  const inviteCompanyTeamMember = async () => {
    if (!selectedCompanyId) return;
    if (!companyTeamDraft.name.trim() || !companyTeamDraft.title.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(companyTeamDraft.email.trim())) { showToast('Add the team member name, job title and a valid email.'); return; }
    if (sharedCompanyMode && sharedCompanyIds.includes(selectedCompanyId)) {
      try {
        const result = await sharedBusinessRequest<{ memberStatus: string }>(`/v1/companies/${selectedCompanyId}/team`, { method: 'POST', body: { name: companyTeamDraft.name.trim(), title: companyTeamDraft.title.trim(), email: companyTeamDraft.email.trim(), role: companyTeamDraft.role } });
        await refreshSharedCompanyData();
        setCompanyTeamDraft({ name: '', title: '', email: '', role: 'Member' }); setModal(null);
        showToast(result.memberStatus === 'active' ? 'Existing platform member added to the company team.' : 'Invitation record saved. No email invitation was sent.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not add company team member.'); }
      return;
    }
    const member: CompanyMember = { id: `team-${Date.now()}`, name: companyTeamDraft.name.trim(), title: companyTeamDraft.title.trim(), email: companyTeamDraft.email.trim(), role: companyTeamDraft.role, initials: initialsFromName(companyTeamDraft.name), tone: 'blue', status: 'invited' };
    setCompanies(networkApi.resources.companies.update(selectedCompanyId, { team: [...(companies.find((item) => item.id === selectedCompanyId)?.team || []), member] }, companies).data);
    setCompanyTeamDraft({ name: '', title: '', email: '', role: 'Member' }); setModal(null);
    showToast('Team invitation added to the local prototype. No email was sent.');
  };
  const removeCompanyTeamMember = async (companyId: string, memberId: string) => {
    const targetCompany = companies.find((item) => item.id === companyId);
    if (sharedCompanyMode && sharedCompanyIds.includes(companyId)) {
      try {
        await sharedBusinessRequest(`/v1/companies/${companyId}/team/${memberId}`, { method: 'DELETE' });
        await refreshSharedCompanyData();
        showToast('Team member removed from the shared company page.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not remove team member.'); }
      return;
    }
    if (targetCompany) setCompanies(networkApi.resources.companies.update(companyId, { team: targetCompany.team.filter((member) => member.id !== memberId || member.role === 'Owner') }, companies).data);
    showToast('Team member removed from this local organisation page.');
  };
  const requestCompanyVerification = async () => {
    if (!selectedCompanyId) return;
    const company = companies.find((item) => item.id === selectedCompanyId);
    if (!company) return;
    if (!companyVerificationDraft.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(companyVerificationDraft.email.trim())) { showToast('Enter a valid company-domain contact email.'); return; }
    const emailDomain = getEmailDomain(companyVerificationDraft.email);
    const websiteDomain = getWebsiteDomain(company.website);
    const matchingDomain = Boolean(websiteDomain && (emailDomain === websiteDomain || emailDomain.endsWith(`.${websiteDomain}`)));
    const verificationNote = `${matchingDomain ? 'Email and website domains match. Independent organisation checks are still required.' : 'Domain mismatch or incomplete public details. An administrator must review supporting evidence.'}${companyVerificationDraft.note.trim() ? ` Additional context: ${companyVerificationDraft.note.trim()}` : ''}`;
    if (sharedCompanyMode && sharedCompanyIds.includes(selectedCompanyId)) {
      try {
        await sharedBusinessRequest(`/v1/companies/${selectedCompanyId}/verification`, { method: 'POST', body: { email: companyVerificationDraft.email.trim(), note: verificationNote } });
        await refreshSharedCompanyData();
        addActivity('Account', 'Organisation verification submitted', `${company.name} is awaiting verification review.`, 'companies', company.name);
        setCompanyVerificationDraft({ email: '', note: '' }); setModal(null);
        showToast('Verification request saved for independent manual review. No verified badge was granted.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not submit verification request.'); }
      return;
    }
    setCompanies(networkApi.resources.companies.update(selectedCompanyId, { verificationStatus: 'pending_review', verificationEmail: companyVerificationDraft.email.trim(), verificationNote }, companies).data);
    addActivity('Account', 'Organisation verification submitted', `${company.name} is awaiting verification review.`, 'companies', company.name);
    setCompanyVerificationDraft({ email: '', note: '' }); setModal(null);
    showToast(matchingDomain ? 'Company verification request submitted. Domain consistency is only a pre-check.' : 'Company verification request submitted for manual review.');
  };
  const decideCompanyVerification = (companyId: string, status: CompanyVerificationStatus, note: string) => {
    if (sharedCompanyMode && sharedCompanyIds.includes(companyId)) { showToast('Shared company verification is pending. Server-side administrator review is not enabled in this release.'); return; }
    setCompanies(networkApi.resources.companies.update(companyId, { verificationStatus: status, verificationNote: note.trim() || (status === 'verified' ? 'Organisation evidence approved by administrator.' : status === 'rejected' ? 'Organisation verification was declined.' : status === 'needs_info' ? 'Additional evidence requested.' : 'Verification status updated.'), verifiedAt: status === 'verified' ? new Date().toISOString() : undefined }, companies).data);
    const reviewedCompany = companies.find((company) => company.id === companyId);
    if (reviewedCompany) addActivity('Account', `Organisation ${status === 'verified' ? 'verified' : status === 'rejected' ? 'verification declined' : status === 'needs_info' ? 'needs more information' : 'status updated'}`, `${reviewedCompany.name} · ${note || status}`, 'companies', reviewedCompany.name);
    showToast(status === 'verified' ? 'Organisation verified in the local admin demo.' : status === 'rejected' ? 'Organisation verification declined.' : status === 'needs_info' ? 'Additional evidence requested.' : 'Organisation verification status updated.');
  };
  const startCompanyUpdate = (company: CompanyProfile) => { setPostAsCompanyId(company.id); setPostType('Post'); setPostDraft(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setModal('compose'); };

  const openEventCreate = () => {
    setEventCreateFromOrganizer(page === 'organizer');
    setEditingEventId(null);
    setEventForm({ title: '', category: 'Business Networking', description: '', startDate: '', endDate: '', startTime: '09:00', endTime: '17:00', location: '', format: 'In person', host: organizerProfile.name || profile.company || profile.name, audience: 'Public', eventUrl: '', registrationUrl: '', capacity: '', priceType: 'Free', ticketPrice: '' });
    setEventTicketTierDrafts([{ id: `tier-${Date.now()}`, name: 'General Admission', price: '', currency: 'USD', quantityLimit: '' }]);
    setModal('event-create');
  };
  const openEventEdit = (eventItem: EventItem) => {
    const toIsoDate = (value?: string) => value || '';
    setEditingEventId(eventItem.id);
    setEventCreateFromOrganizer(true);
    setEventForm({ title: eventItem.title, category: eventItem.category, description: eventItem.description || '', startDate: toIsoDate(eventItem.startDate), endDate: toIsoDate(eventItem.endDate || eventItem.startDate), startTime: eventItem.startTime || '09:00', endTime: eventItem.endTime || '17:00', location: eventItem.location === 'Online' ? '' : eventItem.location, format: eventItem.format, host: eventItem.host, audience: eventItem.audience || 'Public', eventUrl: eventItem.eventUrl || '', registrationUrl: eventItem.registrationUrl || '', capacity: eventItem.capacity ? String(eventItem.capacity) : '', priceType: eventItem.priceType || 'Free', ticketPrice: eventItem.ticketPrice ? String(eventItem.ticketPrice) : '' });
    const savedTiers = eventTicketTiers[eventItem.id] || (eventItem.priceType === 'Paid' ? [{ id: `${eventItem.id}-general`, name: 'General Admission', price: Number(eventItem.ticketPrice || 0), currency: 'USD' }] : []);
    setEventTicketTierDrafts(savedTiers.length ? savedTiers.map((tier) => ({ id: tier.id, name: tier.name, price: String(tier.price), currency: tier.currency, quantityLimit: tier.quantityLimit ? String(tier.quantityLimit) : '' })) : [{ id: `tier-${Date.now()}`, name: 'General Admission', price: '', currency: 'USD', quantityLimit: '' }]);
    setModal('event-edit');
  };
  const updateOrganizerEventStatus = async (eventId: string, status: OrganizerEventStatus) => {
    if (sharedEventMode && sharedEventIds.includes(eventId)) {
      try {
        await sharedBusinessRequest<{ event: SharedEventRecord }>(`/v1/events/${eventId}`, { method: 'PATCH', body: { status } });
        await refreshSharedEventData();
        showToast(`Shared event marked ${status.toLowerCase()}.`);
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not update event status.'); }
      return;
    }
    setOrganizerEventMeta((current) => {
      const existing = current.find((item) => item.eventId === eventId);
      const next: OrganizerEventMeta = { eventId, status, organizerName: organizerProfile.name, updatedAt: new Date().toISOString() };
      return existing ? current.map((item) => item.eventId === eventId ? next : item) : [next, ...current];
    });
    showToast(`Event marked ${status.toLowerCase()} in this local organiser workspace.`);
  };
  const toggleLike = (id: string) => {
    const result = networkApi.resources.posts.toggleLike(id, likedPosts, posts);
    setLikedPosts(result.likedIds);
    setPosts(result.posts);
  };
  const reportPost = (id: string) => {
    if (reportedPosts.includes(id)) { showToast('You have already reported this post in the demo.'); return; }
    setReportedPosts((current) => [...current, id]);
    showToast('Report saved in this browser prototype.');
  };
  const toggleSave = (id: string) => {
    const result = networkApi.resources.posts.toggleSave(id, savedPosts);
    setSavedPosts(result.savedIds);
    showToast(result.saved ? 'Post saved to your library.' : 'Removed from saved items.');
  };
  const openComments = (post: Post) => { setSelectedPost(post); setCommentsDraft(''); setModal('comments'); };
  const addComment = () => {
    if (!selectedPost || !commentsDraft.trim()) return;
    const comment: CommentItem = { id: `comment-${Date.now()}`, author: profile.name, initials: profile.initials, tone: profile.tone, text: commentsDraft.trim(), time: 'Just now' };
    setCommentsByPost(networkApi.resources.comments.add(selectedPost.id, comment, commentsByPost).data);
    setPosts(networkApi.resources.posts.increment(selectedPost.id, 'comments', 1, posts).data);
    addActivity('Content', 'Comment added', `Your comment was added to ${selectedPost.author}'s post.`, 'content', selectedPost.author);
    setCommentsDraft('');
    showToast('Your comment was added in this demo.');
  };
  const sharePost = async (post: Post) => {
    const shareText = [post.title, `${post.author}: ${post.content}`, post.linkUrl].filter(Boolean).join('\n\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title || `${post.author}'s post`, text: shareText, ...(post.linkUrl ? { url: post.linkUrl } : {}) });
        setPosts(networkApi.resources.posts.increment(post.id, 'shares', 1, posts).data);
        showToast('Post shared.');
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(shareText);
      setPosts(networkApi.resources.posts.increment(post.id, 'shares', 1, posts).data);
      showToast('Post text copied to your clipboard.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      showToast('Sharing is unavailable in this browser.');
    }
  };
  const getTicketTiersForEvent = (eventItem: EventItem): EventTicketTier[] => {
    const configured = eventTicketTiers[eventItem.id];
    if (configured?.length) return configured;
    if (eventItem.priceType === 'Paid') return [{ id: `${eventItem.id}-general`, name: 'General Admission', price: Number(eventItem.ticketPrice || 0), currency: 'USD' }];
    return [{ id: `${eventItem.id}-free`, name: 'Free Registration', price: 0, currency: 'USD' }];
  };
  const addEventTicketTier = () => setEventTicketTierDrafts((current) => [...current, { id: `tier-${Date.now()}-${current.length}`, name: current.length === 1 ? 'VIP' : `Ticket ${current.length + 1}`, price: '', currency: 'USD', quantityLimit: '' }]);
  const updateEventTicketTierDraft = (id: string, patch: Partial<EventTicketTierDraft>) => setEventTicketTierDrafts((current) => current.map((tier) => tier.id === id ? { ...tier, ...patch } : tier));
  const removeEventTicketTierDraft = (id: string) => setEventTicketTierDrafts((current) => current.length <= 1 ? current : current.filter((tier) => tier.id !== id));
  const openEventRegistration = (eventItem: EventItem) => {
    const existing = eventRegistrations.find((registration) => registration.eventId === eventItem.id && registration.attendeeAccountId === eventViewerAccountId && registration.status !== 'Cancelled');
    setSelectedEvent(eventItem);
    setSelectedEventRegistrationId(existing?.id || null);
    const tiers = getTicketTiersForEvent(eventItem);
    setEventRegistrationDraft(existing ? { name: existing.name, email: existing.email, company: existing.company, quantity: String(existing.quantity), ticketTierId: existing.ticketTierId } : { name: eventViewerName, email: eventViewerEmail, company: eventViewerCompany, quantity: '1', ticketTierId: tiers[0]?.id || '' });
    setTicketCheckoutAcknowledged(false);
    setModal('event-ticket');
  };
  const submitEventRegistration = async () => {
    if (!selectedEvent) return;
    if (selectedEventRegistrationId) { showToast('You already have a registration for this event.'); return; }
    const name = eventRegistrationDraft.name.trim();
    const email = eventRegistrationDraft.email.trim();
    const quantity = Number(eventRegistrationDraft.quantity);
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) { showToast('Enter the attendee name and a valid email address.'); return; }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) { showToast('Choose a ticket quantity between 1 and 20.'); return; }
    const tiers = getTicketTiersForEvent(selectedEvent);
    const tier = tiers.find((item) => item.id === eventRegistrationDraft.ticketTierId) || tiers[0];
    if (!tier) { showToast('No ticket option is available for this event.'); return; }
    const activeForEvent = eventRegistrations.filter((item) => item.eventId === selectedEvent.id && !['Cancelled', 'Waitlisted'].includes(item.status));
    const registeredSeats = Math.max(selectedEvent.attendees, activeForEvent.reduce((sum, item) => sum + item.quantity, 0));
    if (selectedEvent.capacity && registeredSeats + quantity > selectedEvent.capacity) { showToast(`Only ${Math.max(0, selectedEvent.capacity - registeredSeats)} places remain.`); return; }
    const soldForTier = activeForEvent.filter((item) => item.ticketTierId === tier.id).reduce((sum, item) => sum + item.quantity, 0);
    if (tier.quantityLimit && soldForTier + quantity > tier.quantityLimit) { showToast(`Only ${Math.max(0, tier.quantityLimit - soldForTier)} ${tier.name} tickets remain.`); return; }
    if (sharedEventMode && sharedEventIds.includes(selectedEvent.id)) {
      try {
        const result = await sharedBusinessRequest<{ registration: EventRegistration }>(`/v1/events/${selectedEvent.id}/registrations`, {
          method: 'POST', body: { ticketTierId: tier.id, quantity, name, email, company: eventRegistrationDraft.company.trim(), role: eventViewerRole },
        });
        await refreshSharedEventData();
        setJoinedEvents((current) => current.includes(selectedEvent.id) ? current : [...current, selectedEvent.id]);
        addActivity('Events', tier.price > 0 ? 'Paid ticket registration recorded' : 'Event registration confirmed', `${selectedEvent.title} · ${tier.name} × ${quantity} · ${result.registration.confirmationCode}`, 'events', selectedEvent.host);
        setSelectedEventRegistrationId(result.registration.id);
        setModal(null);
        showToast(tier.price > 0 ? 'Ticket registration recorded. Payment is pending because no payment provider is connected.' : 'Your registration is confirmed and visible in the organiser attendee register.');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Could not complete event registration.');
      }
      return;
    }
    if (tier.price > 0 && !ticketCheckoutAcknowledged) { showToast('Confirm that you understand this is a demo checkout with no payment taken.'); return; }
    const registration: EventRegistration = {
      id: `reg-${crypto.randomUUID()}`, eventId: selectedEvent.id, attendeeAccountId: eventViewerAccountId,
      name, email, company: eventRegistrationDraft.company.trim(), role: eventViewerRole,
      ticketTierId: tier.id, ticketType: tier.name, quantity, unitPrice: tier.price, currency: tier.currency,
      totalAmount: tier.price * quantity, paymentStatus: tier.price > 0 ? 'Demo checkout — no charge' : 'Free registration',
      status: 'Registered', confirmationCode: `NW-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2,6).toUpperCase()}`,
      registeredAt: new Date().toISOString(),
    };
    setEventRegistrations((current) => [registration, ...current]);
    setJoinedEvents((current) => current.includes(selectedEvent.id) ? current : [...current, selectedEvent.id]);
    setEventList((current) => current.map((item) => item.id === selectedEvent.id ? { ...item, attendees: item.attendees + quantity } : item));
    addActivity('Events', tier.price > 0 ? 'Demo ticket order created' : 'Event registration confirmed', `${selectedEvent.title} · ${tier.name} × ${quantity} · ${registration.confirmationCode}`, 'events', selectedEvent.host);
    setSelectedEventRegistrationId(registration.id);
    setModal(null);
    showToast(tier.price > 0 ? 'Demo ticket order recorded. No payment was processed.' : 'Your event registration is confirmed.');
  };
  const cancelEventRegistration = async (registrationId: string) => {
    const registration = eventRegistrations.find((item) => item.id === registrationId && item.attendeeAccountId === eventViewerAccountId);
    if (!registration) return;
    if (sharedEventMode && sharedEventIds.includes(registration.eventId)) {
      try {
        await sharedBusinessRequest<{ registration: EventRegistration }>(`/v1/event-registrations/${registrationId}`, { method: 'PATCH', body: { status: 'Cancelled' } });
        await refreshSharedEventData();
        setJoinedEvents((current) => current.filter((id) => id !== registration.eventId));
        setSelectedEventRegistrationId(null); setModal(null);
        showToast('Shared event registration cancelled. Any actual refund must be handled by the payment provider.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not cancel registration.'); }
      return;
    }
    setEventRegistrations((current) => current.map((item) => item.id === registrationId ? { ...item, status: 'Cancelled' } : item));
    setJoinedEvents((current) => current.filter((id) => id !== registration.eventId));
    setEventList((current) => current.map((item) => item.id === registration.eventId ? { ...item, attendees: Math.max(0, item.attendees - registration.quantity) } : item));
    setSelectedEventRegistrationId(null); setModal(null);
    showToast('Your local event registration has been cancelled. Any actual payment/refund must be handled by the event payment provider.');
  };

  const createEvent = async () => {
    if (!eventForm.title.trim() || !eventForm.description.trim() || !eventForm.startDate || !eventForm.endDate || (eventForm.format !== 'Online' && !eventForm.location.trim())) {
      showToast('Complete the event title, description, start/end dates and required location.');
      return;
    }
    const start = new Date(`${eventForm.startDate}T${eventForm.startTime || '09:00'}:00`);
    const end = new Date(`${eventForm.endDate}T${eventForm.endTime || '17:00'}:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      showToast('The event end date and time must be after the start date and time.');
      return;
    }
    const eventUrl = eventForm.eventUrl.trim();
    const registrationUrl = eventForm.registrationUrl.trim();
    const normaliseUrl = (value: string) => value ? (/^https?:\/\//i.test(value) ? value : `https://${value}`) : '';
    for (const value of [eventUrl, registrationUrl].filter(Boolean)) {
      try { const parsed = new URL(normaliseUrl(value)); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol'); } catch { showToast('Enter valid web links beginning with http:// or https://.'); return; }
    }
    if (eventForm.capacity && (!Number.isInteger(Number(eventForm.capacity)) || Number(eventForm.capacity) < 1)) {
      showToast('Maximum attendees must be a positive whole number.');
      return;
    }
    const validTicketDrafts = eventTicketTierDrafts.filter((tier) => tier.name.trim());
    if (eventForm.priceType === 'Paid' && (!validTicketDrafts.length || validTicketDrafts.some((tier) => !tier.price || Number(tier.price) <= 0 || (tier.quantityLimit && (!Number.isInteger(Number(tier.quantityLimit)) || Number(tier.quantityLimit) < 1))))) {
      showToast('Add at least one ticket type with a valid price and optional positive quantity limit.');
      return;
    }
    const created: EventItem = {
      id: `event-${Date.now()}`, title: eventForm.title.trim(), category: eventForm.category,
      date: start.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      day: start.toLocaleDateString('en', { day: '2-digit' }), month: start.toLocaleDateString('en', { month: 'short' }).toUpperCase(),
      startDate: eventForm.startDate, endDate: eventForm.endDate, startTime: eventForm.startTime, endTime: eventForm.endTime,
      description: eventForm.description.trim(), location: eventForm.format === 'Online' ? 'Online' : eventForm.location.trim(),
      attendees: 0, image: 'event-founders', host: eventForm.host.trim() || profile.company || profile.name,
      format: eventForm.format, audience: eventForm.audience, eventUrl: normaliseUrl(eventUrl), registrationUrl: normaliseUrl(registrationUrl),
      capacity: eventForm.capacity ? Number(eventForm.capacity) : undefined, priceType: eventForm.priceType,
      ticketPrice: eventForm.priceType === 'Paid' ? Number(validTicketDrafts[0]?.price || eventForm.ticketPrice || 0) : undefined, createdBy: profile.name,
    };
    const ticketTiers: EventTicketTier[] = eventForm.priceType === 'Paid' ? validTicketDrafts.map((tier) => ({ id: tier.id || `tier-${crypto.randomUUID()}`, name: tier.name.trim(), price: Number(tier.price), currency: tier.currency, ...(tier.quantityLimit ? { quantityLimit: Number(tier.quantityLimit) } : {}) })) : [{ id: `free-${created.id}`, name: 'Free Registration', price: 0, currency: 'USD' }];
    if (sharedEventMode) {
      const eventPayload = {
        title: created.title, category: created.category, description: created.description, startDate: created.startDate, endDate: created.endDate,
        startTime: created.startTime, endTime: created.endTime, location: created.location, format: created.format, host: created.host,
        audience: created.audience, eventUrl: created.eventUrl, registrationUrl: created.registrationUrl, capacity: created.capacity ?? null,
        priceType: created.priceType, ticketPrice: created.ticketPrice ?? null, image: created.image, organizerName: organizerProfile.name,
        ticketTiers: ticketTiers.map((tier) => ({ id: tier.id, name: tier.name, price: tier.price, currency: tier.currency, quantityLimit: tier.quantityLimit ?? null })),
      };
      try {
        if (editingEventId && sharedEventIds.includes(editingEventId)) {
          const result = await sharedBusinessRequest<{ event: SharedEventRecord }>(`/v1/events/${editingEventId}`, { method: 'PATCH', body: eventPayload });
          await refreshSharedEventData();
          setOrganizerSelectedEventId(result.event.id);
          showToast('Event details saved to the shared organiser workspace.');
        } else if (!editingEventId) {
          const result = await sharedBusinessRequest<{ event: SharedEventRecord }>('/v1/events', { method: 'POST', body: eventPayload });
          await refreshSharedEventData();
          setOrganizerSelectedEventId(result.event.id);
          addActivity('Events', 'Your event listing is published', `${result.event.title} · ${result.event.date}`, 'events', result.event.host);
          showToast('Event published to the shared event directory.');
        } else {
          // Existing sample events remain editable in local demo mode only.
          const existingEvent = eventList.find((item) => item.id === editingEventId);
          setEventList(networkApi.resources.events.update(editingEventId, { ...created, id: editingEventId, attendees: existingEvent?.attendees ?? 0, createdBy: existingEvent?.createdBy || profile.name }, eventList).data);
          setEventTicketTiers((current) => ({ ...current, [editingEventId]: ticketTiers }));
          showToast('Sample event changes saved on this device.');
        }
        setModal(null); setEditingEventId(null); setPage(eventCreateFromOrganizer ? 'organizer' : 'events');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Could not save the event to the shared workspace.');
      }
      return;
    }
    if (editingEventId) {
      const existingEvent = eventList.find((item) => item.id === editingEventId);
      setEventList(networkApi.resources.events.update(editingEventId, { ...created, id: editingEventId, attendees: existingEvent?.attendees ?? 0, createdBy: existingEvent?.createdBy || profile.name }, eventList).data);
      setEventTicketTiers((current) => ({ ...current, [editingEventId]: ticketTiers }));
      setOrganizerEventMeta((current) => {
        const existing = current.find((item) => item.eventId === editingEventId);
        const next: OrganizerEventMeta = { eventId: editingEventId, status: existing?.status || 'Published', organizerName: organizerProfile.name, updatedAt: new Date().toISOString() };
        return existing ? current.map((item) => item.eventId === editingEventId ? next : item) : [next, ...current];
      });
      setModal(null); setEditingEventId(null); setPage(eventCreateFromOrganizer ? 'organizer' : 'events');
      showToast('Event details updated in this browser.');
      return;
    }
    setEventList(networkApi.resources.events.create(created, eventList).data);
    setEventTicketTiers((current) => ({ ...current, [created.id]: ticketTiers }));
    addActivity('Events', 'Your event listing is published', `${created.title} · ${created.date}`, 'events', created.host);
    setOrganizerEventMeta((current) => [{ eventId: created.id, status: 'Published', organizerName: organizerProfile.name, updatedAt: new Date().toISOString() }, ...current]);
    setOrganizerSelectedEventId(created.id);
    setModal(null);
    setPage(eventCreateFromOrganizer ? 'organizer' : 'events');
    showToast('Your event listing has been created in this browser.');
  };
  const conversationIdForPerson = (personId: string) => ({ p1: 'c1', p2: 'c2', p3: 'c3' } as Record<string, string>)[personId] || `new-${personId}`;
  const personIdForConversation = (conversationId: string) => conversationId.startsWith('new-') ? conversationId.slice(4) : ({ c1: 'p1', c2: 'p2', c3: 'p3' } as Record<string, string>)[conversationId] || '';
  const startConversation = (person: Person) => {
    const conversationId = conversationIdForPerson(person.id);
    setChatMessages(networkApi.resources.messages.ensureConversation(conversationId, chatMessages, activeAccountId).data);
    setArchivedConversations((current) => current.filter((id) => id !== conversationId));
    setDeletedConversations((current) => current.filter((id) => id !== conversationId));
    setActiveConversation(conversationId);
    setModal(null);
    navigate('messages');
    setMobileConversationOpen(true);
    setMessageTab('all');
    setReadConversations((current) => current.includes(conversationId) ? current : [...current, conversationId]);
    showToast(`Conversation opened with ${person.name}.`);
  };
  const exportCampaigns = () => {
    const headers = ['Campaign','Objective','Status','Audience','Location','Industry','Roles','Language','Placements','Start date','End date','Spend','Budget','Billing status','Impressions','Reach','Clicks','CTR','Engagements','Leads','Conversions','CPC','CPM','Cost per lead'];
    const rows = [headers, ...campaigns.map((campaign) => [campaign.name, campaign.objective, campaign.status, campaign.audience || '', campaign.location || '', campaign.industry || '', campaign.role || '', campaign.language || '', (campaign.placements || []).join('; '), campaign.startDate || '', campaign.endDate || '', campaign.spend, campaign.budget, campaign.paymentStatus || 'Not charged — prototype', campaign.impressions ?? '', campaign.reach ?? '', campaign.clicks ?? '', campaign.impressions ? `${((campaign.clicks || 0) / campaign.impressions * 100).toFixed(2)}%` : '', campaign.engagements ?? '', campaign.leads ?? '', campaign.conversions ?? '', campaign.clicks ? (Number(String(campaign.spend).replace(/[^0-9.]/g, '')) / campaign.clicks).toFixed(2) : '', campaign.impressions ? (Number(String(campaign.spend).replace(/[^0-9.]/g, '')) / campaign.impressions * 1000).toFixed(2) : '', campaign.leads ? (Number(String(campaign.spend).replace(/[^0-9.]/g, '')) / campaign.leads).toFixed(2) : ''])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'network-campaigns.csv'; link.click(); URL.revokeObjectURL(url);
    showToast('Campaign report exported.');
  };
  const getCampaignEndDate = (startDate: string, days: number) => {
    const end = new Date(`${startDate}T12:00:00`);
    end.setDate(end.getDate() + Math.max(1, days) - 1);
    return toLocalDateInput(end);
  };
  const createCampaignRecord = (status: string) => {
    if (!selectedPost || !canPromotePost(selectedPost)) { showToast('Choose your own public post or a public post from an organisation you manage.'); setCampaignWizardStep(1); return; }
    if (!campaignNameDraft.trim()) { showToast('Give your campaign a name.'); setCampaignWizardStep(1); return; }
    if (campaignPlacements.length === 0) { showToast('Select at least one advertising placement.'); setCampaignWizardStep(2); return; }
    if (campaignBudget < 10) { showToast('The minimum demo campaign budget is $10.'); setCampaignWizardStep(3); return; }
    const today = toLocalDateInput();
    if (!campaignStartDate || campaignStartDate < today) { showToast('Choose today or a future campaign start date.'); setCampaignWizardStep(3); return; }
    if (campaignObjective === 'Leads' && !campaignDestinationUrl.trim()) { showToast('Add a destination URL for a Leads campaign.'); setCampaignWizardStep(3); return; }
    if (campaignDestinationUrl.trim()) {
      try { const url = new URL(/^https?:\/\//i.test(campaignDestinationUrl.trim()) ? campaignDestinationUrl.trim() : `https://${campaignDestinationUrl.trim()}`); if (!['http:','https:'].includes(url.protocol)) throw new Error('Invalid URL'); }
      catch { showToast('Enter a valid destination URL.'); setCampaignWizardStep(3); return; }
    }
    const normalizedUrl = campaignDestinationUrl.trim() ? (/^https?:\/\//i.test(campaignDestinationUrl.trim()) ? campaignDestinationUrl.trim() : `https://${campaignDestinationUrl.trim()}`) : '';
    const nextCampaign: Campaign = {
      id: `camp-${Date.now()}`, name: campaignNameDraft.trim(), objective: campaignObjective, status,
      spend: '$0.00', budget: `$${campaignBudget.toFixed(2)}`, postId: selectedPost.id,
      contentPreview: selectedPost.title || selectedPost.content.slice(0, 220), contentAuthor: selectedPost.author,
      audience: campaignAudience, location: campaignLocation, industry: campaignIndustry, role: campaignRole,
      language: campaignLanguage, placements: campaignPlacements, startDate: campaignStartDate,
      endDate: getCampaignEndDate(campaignStartDate, campaignDays), destinationUrl: normalizedUrl,
      callToAction: campaignCallToAction, createdAt: new Date().toISOString(), impressions: 0, reach: 0, clicks: 0, engagements: 0, leads: 0, conversions: 0,
      paymentStatus: 'Not charged — local prototype',
    };
    setCampaigns(networkApi.resources.campaigns.create(nextCampaign, campaigns, activeAccountId).data);
    addActivity('Advertising', status === 'Draft' ? 'Campaign draft saved' : 'Campaign submitted for review', `${nextCampaign.name} · ${nextCampaign.objective} · ${nextCampaign.budget}`, 'promote');
    setModal(null);
    setPage('promote');
    setCampaignDashboardTab('campaigns');
    setExpandedCampaignId(nextCampaign.id);
    showToast(status === 'Draft' ? 'Campaign draft saved on this device.' : 'Campaign submitted for local admin review. No payment was taken.');
  };
  const submitCampaign = () => createCampaignRecord('Pending review');
  const updateCampaignStatus = (id: string, status: string, adminNote?: string) => {
    setCampaigns(networkApi.resources.campaigns.updateStatus(id, status, campaigns, adminNote, activeAccountId).data);
    const changedCampaign = campaigns.find((campaign) => campaign.id === id);
    if (changedCampaign) addActivity('Advertising', `Campaign ${status.toLowerCase()}`, `${changedCampaign.name} was marked ${status.toLowerCase()} in the local admin workspace.`, 'promote');
    showToast(`Campaign ${status.toLowerCase()} in this local prototype.`);
  };
  const toggleCampaignPlacement = (placement: CampaignPlacement) => {
    setCampaignPlacements((current) => current.includes(placement) ? current.filter((item) => item !== placement) : [...current, placement]);
  };
  const connectionStateFor = (id: string): 'connected' | 'requested' | 'incoming' | 'none' => {
    if (hasSharedNetworkSession()) {
      if (sharedConnectionMembers.some((member) => member.id === id)) return 'connected';
      if (sharedReceivedRequests.some((request) => request.member.id === id)) return 'incoming';
      if (sharedSentRequests.some((request) => request.member.id === id)) return 'requested';
      return 'none';
    }
    return acceptedConnections.includes(id) ? 'connected' : incomingRequests.includes(id) ? 'incoming' : connectedPeople.includes(id) ? 'requested' : 'none';
  };

  const toggleConnect = async (id: string) => {
    const isRealMember = /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id);
    if (!isRealMember) {
      showToast('This is a demo preview, not a registered member. Search for an active NETWORK member to connect.');
      return;
    }
    if (!hasSharedNetworkSession()) {
      setPendingConnectionTarget(id);
      openGlobalAccountLink();
      showToast('Connect this profile once. Your connection request will be sent automatically after sign-in.');
      return;
    }
    try {
      // Read the current server state before deciding whether to send or withdraw.
      // Discover can be opened before My Network, so React's local snapshot may be empty/stale.
      const snapshot = await loadSharedConnectionSnapshot();
      setSharedConnectionMembers(snapshot.connections);
      setSharedReceivedRequests(snapshot.received);
      setSharedSentRequests(snapshot.sent);
      setSharedSuggestedMembers(snapshot.suggestions);
      if (snapshot.connections.some((member) => member.id === id)) {
        showToast('You are already connected.');
        return;
      }
      const sent = snapshot.sent.find((request) => request.member.id === id);
      if (sent) {
        await withdrawSharedConnectionRequest(sent.id);
        showToast('Connection request withdrawn.');
      } else if (snapshot.received.some((request) => request.member.id === id)) {
        showToast('This member has already requested to connect. Open My Network → Received to respond.');
        setNetworkTab('received');
        navigate('network');
        return;
      } else {
        await sendSharedConnectionRequest(id);
        showToast('Connection request sent. The recipient will see it in My Network → Received.');
      }
      await refreshSharedConnectionData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update the connection request.');
    }
  };

  const acceptIncomingRequest = async (id: string) => {
    if (hasSharedNetworkSession()) {
      const request = sharedReceivedRequests.find((item) => item.member.id === id);
      if (!request) { showToast('This connection request is no longer pending. Refresh your network.'); await refreshSharedConnectionData(); return; }
      try {
        await respondToSharedConnectionRequest(request.id, 'accept');
        await refreshSharedConnectionData();
        showToast('Connection accepted. Both members are now connected.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not accept the connection request.'); }
      return;
    }
    showToast('Connect this existing profile once to receive and accept requests.');
    openGlobalAccountLink();
  };

  const declineIncomingRequest = async (id: string) => {
    if (hasSharedNetworkSession()) {
      const request = sharedReceivedRequests.find((item) => item.member.id === id);
      if (!request) { showToast('This connection request is no longer pending.'); await refreshSharedConnectionData(); return; }
      try {
        await respondToSharedConnectionRequest(request.id, 'decline');
        await refreshSharedConnectionData();
        showToast('Connection request declined.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not decline the connection request.'); }
      return;
    }
    showToast('Connect this existing profile once to manage requests.');
    openGlobalAccountLink();
  };

  const removeConnection = async (id: string) => {
    if (hasSharedNetworkSession()) {
      try { await removeSharedConnection(id); await refreshSharedConnectionData(); showToast('Connection removed from both members’ networks.'); }
      catch (error) { showToast(error instanceof Error ? error.message : 'Could not remove this connection.'); }
      return;
    }
    showToast('Connect this existing profile once to manage shared connections.');
    openGlobalAccountLink();
  };
  const toggleJoin = (id: string) => {
    const eventItem = eventList.find((item) => item.id === id);
    if (!eventItem) { showToast('This event could not be found.'); return; }
    const existing = eventRegistrations.find((registration) => registration.eventId === id && registration.attendeeAccountId === eventViewerAccountId && registration.status !== 'Cancelled');
    if (existing) {
      setSelectedEvent(eventItem);
      setSelectedEventRegistrationId(existing.id);
      setEventRegistrationDraft({ name: existing.name, email: existing.email, company: existing.company, quantity: String(existing.quantity), ticketTierId: existing.ticketTierId });
      setModal('event-ticket');
      return;
    }
    if (joinedEvents.includes(id)) {
      const legacyAttendee = organizerAttendees.find((attendee) => attendee.id === `self-${id}`);
      if (legacyAttendee) setOrganizerAttendees((current) => current.filter((attendee) => attendee.id !== legacyAttendee.id));
      setJoinedEvents((current) => current.filter((eventId) => eventId !== id));
      setEventList((current) => current.map((item) => item.id === id ? { ...item, attendees: Math.max(0, item.attendees - 1) } : item));
      setSelectedEvent((current) => current?.id === id ? { ...current, attendees: Math.max(0, current.attendees - 1) } : current);
      showToast('Your local event RSVP has been cancelled.');
      return;
    }
    openEventRegistration(eventItem);
  };
  const sendMessage = () => {
    if (!messageDraft.trim() && !messageAttachmentDraft) return;
    const message: ChatMessage = { id: `msg-${Date.now()}`, text: messageDraft.trim(), sender: 'me', createdAt: Date.now(), status: 'delivered', ...(messageAttachmentDraft ? { attachment: messageAttachmentDraft } : {}) };
    setChatMessages(networkApi.resources.messages.append(activeConversation, message, chatMessages, activeAccountId).data);
    setMessageDraft('');
    setMessageAttachmentDraft(null);
    setEmojiPickerOpen(false);
    setReadConversations((current) => current.includes(activeConversation) ? current : [...current, activeConversation]);
    showToast('Message added to this local demo conversation.');
  };
  const handleMessageAttachment = (file?: File) => {
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { showToast('Choose a file smaller than 1.5 MB for this local demo.'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') setMessageAttachmentDraft({ name: file.name, type: file.type || 'application/octet-stream', dataUrl: reader.result, size: file.size }); };
    reader.onerror = () => showToast('This file could not be opened.');
    reader.readAsDataURL(file);
  };
  const acceptMessageRequest = (request: MessageRequest) => {
    const person = people.find((item) => item.id === request.personId);
    const conversationId = person ? conversationIdForPerson(person.id) : `new-${request.personId}`;
    const incoming: ChatMessage = { id: `msg-${Date.now()}`, text: request.text, sender: 'them', createdAt: request.receivedAt, status: 'delivered' };
    setChatMessages(networkApi.resources.messages.append(conversationId, incoming, chatMessages, activeAccountId).data);
    setMessageRequests((current) => current.filter((item) => item.id !== request.id));
    addActivity('Messages', 'Message request accepted', `${person?.name || 'A member'} can now message you in this conversation.`, 'messages', person?.name);
    setArchivedConversations((current) => current.filter((id) => id !== conversationId));
    setDeletedConversations((current) => current.filter((id) => id !== conversationId));
    setActiveConversation(conversationId);
    setMessageTab('all');
    setPage('messages');
    setMobileConversationOpen(true);
    showToast(`Message request accepted${person ? ` — you can now reply to ${person.name}` : ''}.`);
  };
  const declineMessageRequest = (requestId: string) => {
    setMessageRequests((current) => current.filter((item) => item.id !== requestId));
    showToast('Message request declined.');
  };
  const archiveConversation = (conversationId: string) => {
    setArchivedConversations((current) => current.includes(conversationId) ? current : [...current, conversationId]);
    setChatMenuOpen(false);
    setMobileConversationOpen(false);
    if (activeConversation === conversationId) setActiveConversation('');
    showToast('Conversation archived.');
  };
  const unarchiveConversation = (conversationId: string) => {
    setArchivedConversations((current) => current.filter((id) => id !== conversationId));
    setChatMenuOpen(false);
    setMessageTab('all');
    showToast('Conversation moved back to your inbox.');
  };
  const deleteConversation = (conversationId: string) => {
    setChatMessages(networkApi.resources.messages.removeConversation(conversationId, chatMessages, activeAccountId).data);
    setArchivedConversations((current) => current.filter((id) => id !== conversationId));
    setDeletedConversations((current) => current.includes(conversationId) ? current : [...current, conversationId]);
    setChatMenuOpen(false);
    setMobileConversationOpen(false);
    if (activeConversation === conversationId) setActiveConversation('');
    showToast('Conversation deleted from this browser.');
  };
  const blockConversationPerson = (conversationId: string) => {
    const personId = personIdForConversation(conversationId);
    if (personId) setBlockedPeople((current) => current.includes(personId) ? current : [...current, personId]);
    setChatMenuOpen(false);
    setMobileConversationOpen(false);
    showToast('Member blocked in this local demo.');
  };
  const simulateReadReceipt = (conversationId: string) => {
    setChatMessages(networkApi.resources.messages.markOutgoingRead(conversationId, chatMessages, activeAccountId).data);
    setChatMenuOpen(false);
    showToast('Demo read receipts updated for this conversation.');
  };
  const reportConversation = (conversationId: string) => {
    const personId = personIdForConversation(conversationId);
    const person = people.find((item) => item.id === personId);
    setReportedConversations((current) => current.includes(conversationId) ? current : [...current, conversationId]);
    setChatMenuOpen(false);
    showToast(`Report saved in this browser${person ? ` for ${person.name}` : ''}. It has not been sent to a server.`);
  };
  const navigate = (target: PageKey) => {
    setPage(target);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
    setAppearanceOpen(false);
    setMoreNavOpen(false);
    if (target === 'messages') setMobileConversationOpen(false);
  };
  const openActivityItem = (item: ActivityItem) => {
    markActivityRead(item.id, true);
    if (item.category === 'Connections') setNetworkTab('received');
    if (item.category === 'Messages') setMessageTab('all');
    navigate(item.targetPage);
  };
  const openMessageForPerson = (personId: string) => {
    const person = people.find((item) => item.id === personId);
    if (person) startConversation(person);
  };


  const managedEvents = eventList.filter((eventItem) => eventItem.createdBy === profile.name || (sharedEventMode && (eventItem as SharedEventRecord).viewerIsOwner === true) || organizerEventMeta.some((meta) => meta.eventId === eventItem.id && meta.organizerName === organizerProfile.name));
  const selectedManagedEvent = managedEvents.find((item) => item.id === organizerSelectedEventId) || managedEvents[0] || null;
  const updateAttendeeStatus = async (attendeeId: string, status: OrganizerAttendeeStatus) => {
    const registration = eventRegistrations.find((item) => item.id === attendeeId);
    const manualAttendee = organizerAttendees.find((item) => item.id === attendeeId);
    const previousStatus = registration?.status || manualAttendee?.status;
    const eventId = registration?.eventId || manualAttendee?.eventId;
    const seatCount = registration?.quantity || 1;
    if (registration && eventId && sharedEventMode && sharedEventIds.includes(eventId)) {
      try {
        if (status === 'Checked in') {
          await sharedBusinessRequest<{ registration: EventRegistration }>(`/v1/event-registrations/${attendeeId}/check-in`, { method: 'POST' });
        } else if (status === 'Cancelled') {
          await sharedBusinessRequest<{ registration: EventRegistration }>(`/v1/event-registrations/${attendeeId}`, { method: 'PATCH', body: { status: 'Cancelled' } });
        } else if (status !== 'Registered') {
          showToast('Waitlisting shared attendees is not enabled yet. No record was changed.');
          return;
        } else {
          showToast('Shared registrations cannot be reset to Registered.');
          return;
        }
        await refreshSharedEventData();
        showToast(status === 'Checked in' ? 'Attendee checked in on the shared event register.' : 'Attendee registration cancelled on the shared event register.');
      } catch (error) { showToast(error instanceof Error ? error.message : 'Could not update the attendee record.'); }
      return;
    }
    setOrganizerAttendees((current) => current.map((attendee) => attendee.id === attendeeId ? { ...attendee, status } : attendee));
    setEventRegistrations((current) => current.map((item) => item.id === attendeeId ? { ...item, status } : item));
    if (eventId && previousStatus) {
      const wasActive = !['Cancelled', 'Waitlisted'].includes(previousStatus);
      const isActive = !['Cancelled', 'Waitlisted'].includes(status);
      if (wasActive !== isActive) setEventList((current) => current.map((item) => item.id === eventId ? { ...item, attendees: Math.max(0, item.attendees + (isActive ? seatCount : -seatCount)) } : item));
    }
    showToast(`Attendee status updated to ${status.toLowerCase()}.`);
  };
  const addDemoAttendee = () => {
    if (!selectedManagedEvent) return;
    const already = organizerAttendees.filter((item) => item.eventId === selectedManagedEvent.id);
    const candidates = people.filter((person) => !already.some((attendee) => attendee.name === person.name));
    const candidate = candidates[0];
    if (!candidate) { showToast('All sample members have already been added to this event.'); return; }
    setOrganizerAttendees((current) => [{ id: `demo-attendee-${Date.now()}`, eventId: selectedManagedEvent.id, name: candidate.name, email: `${candidate.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.test`, company: candidate.company, role: candidate.role, ticket: 'Demo registration', status: 'Registered', joinedAt: new Date().toISOString(), source: 'demo' }, ...current]);
    setEventList((current) => current.map((item) => item.id === selectedManagedEvent.id ? { ...item, attendees: item.attendees + 1 } : item));
    showToast(`${candidate.name} added as a clearly labelled demo attendee.`);
  };
  const exportOrganizerAttendees = () => {
    if (!selectedManagedEvent) return;
    const ticketRows: OrganizerAttendee[] = eventRegistrations.filter((item) => item.eventId === selectedManagedEvent.id).map((item) => ({ id: item.id, eventId: item.eventId, name: item.name, email: item.email, company: item.company, role: item.role, ticket: `${item.ticketType} × ${item.quantity}`, status: item.status, joinedAt: item.registeredAt, source: 'member' as const, paymentStatus: item.paymentStatus, totalAmount: item.totalAmount, currency: item.currency, quantity: item.quantity, confirmationCode: item.confirmationCode }));
    const manualRows = organizerAttendees.filter((item) => item.eventId === selectedManagedEvent.id && !eventRegistrations.some((registration) => registration.id === item.id));
    const rows = [...ticketRows, ...manualRows];
    const csv = [['Name','Email','Company','Role','Ticket','Quantity','Payment status','Recorded ticket value','Currency','Confirmation code','Status','Registered at','Source'], ...rows.map((item) => [item.name,item.email,item.company,item.role,item.ticket,item.quantity ?? 1,item.paymentStatus ?? 'Not recorded',item.totalAmount ?? '',item.currency ?? '',item.confirmationCode ?? '',item.status,item.joinedAt,item.source])].map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `${selectedManagedEvent.title.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-attendees.csv`; link.click(); URL.revokeObjectURL(url);
    showToast('Attendee CSV exported. Demo records are labelled in the Source column.');
  };
  const openOrganizerRecord = (kind: OrganizerRecordKind) => { if (!selectedManagedEvent) { showToast('Create or select an event first.'); return; } setOrganizerRecordKind(kind); setOrganizerRecordDraft({ ...emptyOrganizerRecord }); setModal('organizer-record'); };
  const saveOrganizerRecord = () => {
    if (!selectedManagedEvent) return;
    const draft = organizerRecordDraft;
    if (organizerRecordKind === 'speaker') {
      if (!draft.name.trim() || !draft.title.trim()) { showToast('Add the speaker name and title.'); return; }
      setOrganizerSpeakers((current) => [{ id: `speaker-${Date.now()}`, eventId: selectedManagedEvent.id, name: draft.name.trim(), title: draft.title.trim(), organisation: draft.organisation.trim(), session: draft.session.trim(), email: draft.email.trim(), status: 'Invited' }, ...current]);
      showToast('Speaker added to the event programme.');
    } else if (organizerRecordKind === 'exhibitor') {
      if (!draft.name.trim() || !draft.category.trim()) { showToast('Add the exhibitor company and category.'); return; }
      setOrganizerExhibitors((current) => [{ id: `exhibitor-${Date.now()}`, eventId: selectedManagedEvent.id, company: draft.name.trim(), category: draft.category.trim(), contact: draft.contact.trim(), email: draft.email.trim(), website: draft.website.trim(), booth: draft.booth.trim(), status: 'Invited' }, ...current]);
      showToast('Exhibitor added to the event directory.');
    } else if (organizerRecordKind === 'sponsor') {
      if (!draft.name.trim() || !draft.tier.trim()) { showToast('Add the sponsor organisation and package.'); return; }
      setOrganizerSponsors((current) => [{ id: `sponsor-${Date.now()}`, eventId: selectedManagedEvent.id, company: draft.name.trim(), tier: draft.tier.trim(), amount: Math.max(0, Number(draft.amount) || 0), contact: draft.contact.trim(), email: draft.email.trim(), status: 'Prospect' }, ...current]);
      showToast('Sponsor prospect added.');
    } else {
      if (!draft.title.trim() || !draft.message.trim()) { showToast('Add an announcement title and message.'); return; }
      setOrganizerAnnouncements((current) => [{ id: `announcement-${Date.now()}`, eventId: selectedManagedEvent.id, title: draft.title.trim(), message: draft.message.trim(), createdAt: new Date().toISOString() }, ...current]);
      addActivity('Events', 'Event announcement published', `${draft.title.trim()} · ${selectedManagedEvent.title}`, 'organizer', selectedManagedEvent.title);
      showToast('Announcement published to this local event community.');
    }
    setModal(null);
  };
  const removeOrganizerRecord = (kind: 'speaker' | 'exhibitor' | 'sponsor' | 'announcement', id: string) => {
    if (kind === 'speaker') setOrganizerSpeakers((current) => current.filter((item) => item.id !== id));
    if (kind === 'exhibitor') setOrganizerExhibitors((current) => current.filter((item) => item.id !== id));
    if (kind === 'sponsor') setOrganizerSponsors((current) => current.filter((item) => item.id !== id));
    if (kind === 'announcement') setOrganizerAnnouncements((current) => current.filter((item) => item.id !== id));
    showToast(`${kind[0].toUpperCase()}${kind.slice(1)} removed from this local event workspace.`);
  };
  const saveOrganizerProfile = (form: OrganizerProfile) => {
    if (!form.name.trim()) { showToast('Enter the organiser or organisation name.'); return; }
    setOrganizerProfile(form); setModal(null); showToast('Organiser profile saved on this device.');
  };

  const renderOrganizer = () => {
    const event = selectedManagedEvent;
    const registeredRows: OrganizerAttendee[] = event ? eventRegistrations.filter((registration) => registration.eventId === event.id).map((registration) => ({ id: registration.id, eventId: registration.eventId, name: registration.name, email: registration.email, company: registration.company, role: registration.role, ticket: `${registration.ticketType} × ${registration.quantity}`, status: registration.status, joinedAt: registration.registeredAt, source: 'member' as const, paymentStatus: registration.paymentStatus, totalAmount: registration.totalAmount, currency: registration.currency, quantity: registration.quantity, confirmationCode: registration.confirmationCode })) : [];
    const manualRows = event ? organizerAttendees.filter((item) => item.eventId === event.id && !eventRegistrations.some((registration) => registration.id === item.id)) : [];
    const eventAttendees = [...registeredRows, ...manualRows];
    const ticketValueByCurrency = eventAttendees.reduce<Record<string, number>>((totals, attendee) => {
      if (attendee.totalAmount && attendee.currency && attendee.paymentStatus?.toLowerCase().includes('demo checkout')) totals[attendee.currency] = (totals[attendee.currency] || 0) + attendee.totalAmount;
      return totals;
    }, {});
    const ticketValueLabel = Object.entries(ticketValueByCurrency).map(([currency, amount]) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)).join(' · ') || '—';
    const attendeeQuery = organizerAttendeeSearch.trim().toLowerCase();
    const filteredAttendees = eventAttendees.filter((item) => !attendeeQuery || `${item.name} ${item.email} ${item.company} ${item.role} ${item.status}`.toLowerCase().includes(attendeeQuery));
    const eventSpeakers = event ? organizerSpeakers.filter((item) => item.eventId === event.id) : [];
    const eventExhibitors = event ? organizerExhibitors.filter((item) => item.eventId === event.id) : [];
    const eventSponsors = event ? organizerSponsors.filter((item) => item.eventId === event.id) : [];
    const eventAnnouncements = event ? organizerAnnouncements.filter((item) => item.eventId === event.id) : [];
    const eventStatus = (eventId: string) => organizerEventMeta.find((item) => item.eventId === eventId)?.status || (eventList.find((item) => item.id === eventId) as SharedEventRecord | undefined)?.status || 'Published';
    const totalRsvps = managedEvents.reduce((sum, item) => sum + organizerAttendees.filter((attendee) => attendee.eventId === item.id && !['Cancelled', 'Waitlisted'].includes(attendee.status) && !eventRegistrations.some((registration) => registration.id === attendee.id)).length + eventRegistrations.filter((registration) => registration.eventId === item.id && !['Cancelled', 'Waitlisted'].includes(registration.status)).reduce((count, registration) => count + registration.quantity, 0), 0);
    const tabItems: { key: OrganizerTab; label: string; icon: typeof CalendarDays }[] = [
      { key: 'overview', label: 'Overview', icon: BarChart3 }, { key: 'events', label: 'Events', icon: CalendarDays }, { key: 'attendees', label: 'Attendees', icon: Users }, { key: 'speakers', label: 'Speakers', icon: Mic }, { key: 'exhibitors', label: 'Exhibitors', icon: Store }, { key: 'sponsors', label: 'Sponsors', icon: Handshake }, { key: 'community', label: 'Community', icon: MessageCircle }, { key: 'analytics', label: 'Analytics', icon: BarChart3 },
    ];
    const eventSelector = <label className="organizer-event-select"><span>Managing event</span><select value={event?.id || ''} onChange={(e) => setOrganizerSelectedEventId(e.target.value)}><option value="" disabled>Select an event</option>{managedEvents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>;
    const eventRequired = !event ? <div className="organizer-empty"><CalendarDays size={30}/><h3>Select or create an event</h3><p>Your organiser tools will appear once you have created an event listing. Start with an event, then manage its attendees, speakers, exhibitors, sponsors and community.</p><button className="button button-primary" onClick={openEventCreate}><Plus size={15}/> Create your first event</button></div> : null;
    return <>
      <SectionTitle eyebrow="EVENT OPERATIONS" title="Organiser workspace" description="Create events, manage attendees and coordinate the people and partners around every gathering." action={<div className="organizer-header-actions"><button className="button button-outline" onClick={() => { setOrganizerProfileDraft(organizerProfile); setModal('organizer-profile'); }}><Settings size={14}/> Organiser profile</button><button className="button button-primary" onClick={openEventCreate}><Plus size={15}/> Create event</button></div>} />
      {sharedEventMode && <div className="b2b-data-mode is-shared"><span className="b2b-data-mode-indicator"/><div><strong>Shared organiser workspace</strong><small>Events, attendee registrations and check-in status are saved on the shared API.</small></div><button className="button button-outline button-small" onClick={() => refreshSharedEventData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Refresh</button></div>}
      <div className="organizer-hero"><div><span className="eyebrow">YOUR EVENT OPERATIONS HUB</span><h2>{organizerProfile.name || profile.name}</h2><p>{organizerProfile.about || 'Manage your events and build lasting communities.'}</p><div className="organizer-hero-meta"><span><CalendarDays size={13}/>{managedEvents.length} events</span><span><Users size={13}/>{totalRsvps} local attendee records</span><span><Handshake size={13}/>{eventSponsors.length} sponsors on selected event</span></div></div><div className="organizer-hero-orbit"><BriefcaseBusiness size={42}/></div></div>
      <div className="organizer-stat-grid"><div className="organizer-stat"><span>My events</span><strong>{managedEvents.length}</strong><small>Events created by your account</small></div><div className="organizer-stat"><span>Published</span><strong>{managedEvents.filter((item) => eventStatus(item.id) === 'Published').length}</strong><small>Visible in event discovery</small></div><div className="organizer-stat"><span>Attendee records</span><strong>{totalRsvps}</strong><small>Member registrations and sample records</small></div><div className="organizer-stat"><span>Event partners</span><strong>{organizerSpeakers.length + organizerExhibitors.length + organizerSponsors.length}</strong><small>Speakers, exhibitors and sponsors</small></div></div>
      <div className="organizer-workspace-tabs">{tabItems.map((tab) => { const Icon = tab.icon; return <button key={tab.key} className={organizerTab === tab.key ? 'active' : ''} onClick={() => setOrganizerTab(tab.key)}><Icon size={15}/>{tab.label}</button>; })}</div>
      {organizerTab === 'overview' && <div className="organizer-overview-grid"><section className="organizer-panel"><div className="organizer-panel-head"><div><h3>Event at a glance</h3><p>Choose an event to see its operations summary.</p></div>{eventSelector}</div>{eventRequired || <><div className="organizer-selected-event"><div className={`event-art ${event?.image}`}><span className="event-category">{event?.category}</span><div className="event-date-badge"><strong>{event?.day}</strong><span>{event?.month}</span></div><div className="event-art-label">{event?.format.toUpperCase()}</div></div><div className="organizer-selected-copy"><span className={`organizer-status status-${eventStatus(event!.id).toLowerCase()}`}>{eventStatus(event!.id)}</span><h3>{event?.title}</h3><p>{event?.date} · {event?.location}</p><div className="organizer-quick-actions"><button className="button button-outline button-small" onClick={() => openEventEdit(event!)}><Pencil size={13}/> Edit details</button><button className="button button-outline button-small" onClick={() => { setSelectedEvent(event); setModal('event-details'); }}><Eye size={13}/> View listing</button></div></div></div><div className="organizer-checklist"><div><CheckCircle2 size={15}/><span>Event listing created</span></div><div className={eventAttendees.length ? 'is-done' : ''}><Users size={15}/><span>{eventAttendees.length ? `${eventAttendees.length} attendee records added` : 'Add or receive attendee registrations'}</span></div><div className={eventSpeakers.length ? 'is-done' : ''}><Mic size={15}/><span>{eventSpeakers.length ? `${eventSpeakers.length} speakers added` : 'Add speakers to your programme'}</span></div><div className={eventSponsors.length ? 'is-done' : ''}><Handshake size={15}/><span>{eventSponsors.length ? `${eventSponsors.length} sponsors added` : 'Track your sponsor pipeline'}</span></div></div></>}</section><aside className="organizer-panel"><div className="organizer-panel-head"><div><h3>Recent community updates</h3><p>Keep attendees informed.</p></div><button className="button button-outline button-small" disabled={!event} onClick={() => openOrganizerRecord('announcement')}><Plus size={13}/> Post update</button></div>{eventAnnouncements.length ? eventAnnouncements.slice(0,3).map((item) => <article className="organizer-announcement" key={item.id}><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></article>) : <div className="organizer-mini-empty">No event announcements yet.</div>}</aside></div>}
      {organizerTab === 'events' && <section className="organizer-panel"><div className="organizer-panel-head"><div><h3>Manage events</h3><p>Edit details, update status and open public listings.</p></div><div className="organizer-panel-actions"><div className="admin-search"><Search size={14}/><input value={organizerEventSearch} onChange={(e) => setOrganizerEventSearch(e.target.value)} placeholder="Search your events"/></div><button className="button button-primary button-small" onClick={openEventCreate}><Plus size={13}/> New event</button></div></div>{managedEvents.filter((item) => !organizerEventSearch || `${item.title} ${item.category} ${item.location}`.toLowerCase().includes(organizerEventSearch.toLowerCase())).length ? <div className="organizer-event-list">{managedEvents.filter((item) => !organizerEventSearch || `${item.title} ${item.category} ${item.location}`.toLowerCase().includes(organizerEventSearch.toLowerCase())).map((item) => <article className="organizer-event-row" key={item.id}><div className="organizer-event-date"><strong>{item.day}</strong><span>{item.month}</span></div><div className="organizer-event-copy"><strong>{item.title}</strong><span>{item.category} · {item.date} · {item.location}</span><small>{item.attendees} public attendee count · {item.format}</small></div><span className={`organizer-status status-${eventStatus(item.id).toLowerCase()}`}>{eventStatus(item.id)}</span><div className="organizer-row-actions"><button className="icon-button subtle" title="Manage this event" onClick={() => setOrganizerSelectedEventId(item.id)}><ListChecks size={15}/></button><button className="icon-button subtle" title="Edit event" onClick={() => openEventEdit(item)}><Pencil size={15}/></button><button className="icon-button subtle" title="View public listing" onClick={() => { setSelectedEvent(item); setModal('event-details'); }}><Eye size={15}/></button><select aria-label={`Set status for ${item.title}`} value={eventStatus(item.id)} onChange={(e) => updateOrganizerEventStatus(item.id, e.target.value as OrganizerEventStatus)}><option>Published</option><option>Draft</option><option>Completed</option><option>Cancelled</option></select></div></article>)}</div> : <div className="organizer-empty compact"><CalendarDays size={26}/><strong>No events match your search.</strong><button className="button button-outline button-small" onClick={() => setOrganizerEventSearch('')}>Clear search</button></div>}</section>}
      {['attendees','speakers','exhibitors','sponsors','community'].includes(organizerTab) && <section className="organizer-panel"><div className="organizer-panel-head"><div><h3>{({attendees:'Attendee management',speakers:'Speakers & programme',exhibitors:'Exhibitor directory',sponsors:'Sponsor management',community:'Event community'} as Record<string,string>)[organizerTab]}</h3><p>{event ? `Managing ${event.title}` : 'Select an event to continue.'}</p></div>{eventSelector}</div>{eventRequired || <>
        {organizerTab === 'attendees' && <><div className="organizer-toolbar"><div className="admin-search"><Search size={14}/><input value={organizerAttendeeSearch} onChange={(e) => setOrganizerAttendeeSearch(e.target.value)} placeholder="Search attendee name, company or email"/></div><div className="organizer-panel-actions">{!sharedEventMode && <button className="button button-outline button-small" onClick={addDemoAttendee}><Plus size={13}/> Add demo attendee</button>}<button className="button button-outline button-small" onClick={exportOrganizerAttendees}><Download size={13}/> Export CSV</button></div></div>{filteredAttendees.length ? <div className="organizer-data-list">{filteredAttendees.map((item) => <article className="organizer-data-row" key={item.id}><Avatar initials={initialsFromName(item.name)} tone="blue" size="sm"/><div className="organizer-data-copy"><strong>{item.name}{item.source === 'demo' && <span className="organizer-demo-label">DEMO</span>}</strong><small>{item.role} · {item.company || 'Independent'} · {item.email || 'No email'} · {item.ticket}{item.paymentStatus ? ` · ${item.paymentStatus}` : ''}{item.confirmationCode ? ` · ${item.confirmationCode}` : ''}</small></div><span className={`organizer-status status-${item.status.toLowerCase().replace(' ','-')}`}>{item.status}</span><select aria-label={`Attendee status for ${item.name}`} value={item.status} onChange={(e) => updateAttendeeStatus(item.id, e.target.value as OrganizerAttendeeStatus)}><option>Registered</option><option>Checked in</option>{!sharedEventMode && <option>Waitlisted</option>}<option>Cancelled</option></select></article>)}</div> : <div className="organizer-empty compact"><Users size={26}/><strong>No attendee registrations recorded yet.</strong><span>{sharedEventMode ? 'Attendees will appear here when members register for this shared event.' : 'Attendees will appear when members RSVP. Add a demo attendee to test the organiser controls.'}</span>{!sharedEventMode && <button className="button button-outline button-small" onClick={addDemoAttendee}>Add demo attendee</button>}</div>}<p className="organizer-note"><AlertTriangle size={14}/> {sharedEventMode ? 'Member registrations are loaded from the shared event database. Paid tickets remain pending until a payment provider confirms payment; check-in is blocked for unpaid tickets.' : 'Sample attendees are labelled DEMO. Member-submitted registrations are saved in this browser and appear here; paid checkout is simulated and no payment is collected.'}</p></>}
        {organizerTab === 'speakers' && <><div className="organizer-toolbar"><p className="organizer-muted">Manage speakers, their sessions and invitation status.</p><button className="button button-primary button-small" onClick={() => openOrganizerRecord('speaker')}><Plus size={13}/> Add speaker</button></div>{eventSpeakers.length ? <div className="organizer-card-grid">{eventSpeakers.map((item) => <article className="organizer-record-card" key={item.id}><div className="organizer-record-icon"><Mic size={18}/></div><div className="organizer-record-main"><strong>{item.name}</strong><span>{item.title}{item.organisation ? ` · ${item.organisation}` : ''}</span><small>{item.session || 'Session not assigned'} · {item.email || 'No email added'}</small></div><select value={item.status} onChange={(e) => setOrganizerSpeakers((current) => current.map((row) => row.id === item.id ? { ...row, status: e.target.value as OrganizerSpeaker['status'] } : row))}><option>Invited</option><option>Confirmed</option><option>Declined</option></select><button className="icon-button subtle" title="Remove speaker" onClick={() => removeOrganizerRecord('speaker',item.id)}><Trash2 size={15}/></button></article>)}</div> : <div className="organizer-empty compact"><Mic size={26}/><strong>No speakers added yet.</strong><span>Build your speaker directory and programme.</span><button className="button button-primary button-small" onClick={() => openOrganizerRecord('speaker')}>Add first speaker</button></div>}</>}
        {organizerTab === 'exhibitors' && <><div className="organizer-toolbar"><p className="organizer-muted">Manage exhibitor organisations, categories and booth assignments.</p><button className="button button-primary button-small" onClick={() => openOrganizerRecord('exhibitor')}><Plus size={13}/> Add exhibitor</button></div>{eventExhibitors.length ? <div className="organizer-data-list">{eventExhibitors.map((item) => <article className="organizer-data-row" key={item.id}><div className="organizer-record-icon"><Store size={17}/></div><div className="organizer-data-copy"><strong>{item.company}</strong><small>{item.category} · Booth {item.booth || 'TBA'} · {item.contact || 'Contact not added'}</small></div><span className={`organizer-status status-${item.status.toLowerCase()}`}>{item.status}</span><button className="icon-button subtle" title="Remove exhibitor" onClick={() => removeOrganizerRecord('exhibitor',item.id)}><Trash2 size={15}/></button></article>)}</div> : <div className="organizer-empty compact"><Store size={26}/><strong>No exhibitors added yet.</strong><span>Add companies participating in your event.</span><button className="button button-primary button-small" onClick={() => openOrganizerRecord('exhibitor')}>Add first exhibitor</button></div>}</>}
        {organizerTab === 'sponsors' && <><div className="organizer-toolbar"><p className="organizer-muted">Track sponsor prospects, packages and commercial status.</p><button className="button button-primary button-small" onClick={() => openOrganizerRecord('sponsor')}><Plus size={13}/> Add sponsor</button></div>{eventSponsors.length ? <div className="organizer-data-list">{eventSponsors.map((item) => <article className="organizer-data-row" key={item.id}><div className="organizer-record-icon"><Handshake size={17}/></div><div className="organizer-data-copy"><strong>{item.company}</strong><small>{item.tier} · {item.amount ? `$${item.amount.toLocaleString()}` : 'Amount not set'} · {item.contact || 'Contact not added'}</small></div><select value={item.status} onChange={(e) => setOrganizerSponsors((current) => current.map((row) => row.id === item.id ? { ...row, status: e.target.value as OrganizerSponsor['status'] } : row))}><option>Prospect</option><option>Contacted</option><option>Confirmed</option><option>Paid</option></select><button className="icon-button subtle" title="Remove sponsor" onClick={() => removeOrganizerRecord('sponsor',item.id)}><Trash2 size={15}/></button></article>)}</div> : <div className="organizer-empty compact"><Handshake size={26}/><strong>No sponsors added yet.</strong><span>Track sponsor prospects and commercial packages.</span><button className="button button-primary button-small" onClick={() => openOrganizerRecord('sponsor')}>Add first sponsor</button></div>}</>}
        {organizerTab === 'community' && <><div className="organizer-toolbar"><p className="organizer-muted">Publish updates for this event community.</p><button className="button button-primary button-small" onClick={() => openOrganizerRecord('announcement')}><Plus size={13}/> New announcement</button></div>{eventAnnouncements.length ? eventAnnouncements.map((item) => <article className="organizer-announcement organizer-announcement-large" key={item.id}><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small><button className="text-button danger-text" onClick={() => removeOrganizerRecord('announcement',item.id)}>Delete announcement</button></article>) : <div className="organizer-empty compact"><MessageCircle size={26}/><strong>No community updates yet.</strong><span>Share logistics, schedule changes or useful event information.</span><button className="button button-primary button-small" onClick={() => openOrganizerRecord('announcement')}>Publish first update</button></div>}</>}
      </>}</section>}
      {organizerTab === 'analytics' && <section className="organizer-panel"><div className="organizer-panel-head"><div><h3>Event performance</h3><p>Registration, ticket, check-in and partner metrics recorded in this browser.</p></div>{eventSelector}</div>{eventRequired || <><div className="organizer-stat-grid compact-stats"><div className="organizer-stat"><span>Attendee records</span><strong>{eventAttendees.length}</strong><small>Registrations stored locally</small></div><div className="organizer-stat"><span>Checked in</span><strong>{eventAttendees.filter((item) => item.status === 'Checked in').length}</strong><small>Marked by organiser</small></div><div className="organizer-stat"><span>Speakers</span><strong>{eventSpeakers.length}</strong><small>{eventSpeakers.filter((item) => item.status === 'Confirmed').length} confirmed</small></div><div className="organizer-stat"><span>Partners</span><strong>{eventExhibitors.length + eventSponsors.length}</strong><small>Exhibitors and sponsors</small></div><div className="organizer-stat"><span>Recorded ticket value</span><strong>{ticketValueLabel}</strong><small>Demo checkout values by currency · no payment taken</small></div></div><div className="organizer-analytics-grid"><div><span>Attendee registrations</span><strong>{eventAttendees.length}</strong><div className="organizer-bar-track"><i style={{width:`${Math.min(100,eventAttendees.length ? Math.max(10,eventAttendees.length * 18) : 0)}%`}}/></div></div><div><span>Speaker confirmations</span><strong>{eventSpeakers.filter((item) => item.status === 'Confirmed').length} / {eventSpeakers.length}</strong><div className="organizer-bar-track"><i style={{width:`${eventSpeakers.length ? eventSpeakers.filter((item) => item.status === 'Confirmed').length / eventSpeakers.length * 100 : 0}%`}}/></div></div><div><span>Sponsor pipeline</span><strong>${eventSponsors.reduce((sum,item) => sum + (item.status === 'Confirmed' || item.status === 'Paid' ? item.amount : 0),0).toLocaleString()}</strong><div className="organizer-bar-track"><i style={{width:`${Math.min(100,eventSponsors.reduce((sum,item) => sum + item.amount,0) ? eventSponsors.filter((item) => ['Confirmed','Paid'].includes(item.status)).reduce((sum,item) => sum + item.amount,0) / eventSponsors.reduce((sum,item) => sum + item.amount,0) * 100 : 0)}%`}}/></div></div></div></>}</section>}
    </>;
  };

  const renderHome = () => {
    const upcomingCount = eventList.filter((item) => {
      const date = item.startDate ? new Date(`${item.startDate}T23:59:59`) : new Date(item.date);
      return !Number.isNaN(date.getTime()) && date >= new Date();
    }).length;
    const profilePostsCount = posts.filter((post) => post.author === profile.name).length;
    return (
      <div className="home-linkedin-layout">
        <aside className="home-left-rail">
          <section className="home-profile-card">
            <div className="home-profile-cover" style={getProfileCoverStyle(profile)} />
            <div className="home-profile-body">
              <Avatar initials={profile.initials} tone={profile.tone} size="xl" image={profile.avatarUrl}/>
              <button className="home-profile-name" onClick={() => navigate('profile')}>{profile.name}</button>
              <p>{profile.role}</p>
              <small>{profile.company}</small>
              <span className="home-profile-location"><MapPin size={13}/>{profile.location}</span>
            </div>
            <div className="home-profile-stats">
              <button onClick={() => navigate('network')}><span>Connections</span><strong>{acceptedConnections.length}</strong></button>
              <button onClick={() => navigate('content')}><span>Posts</span><strong>{profilePostsCount}</strong></button>
            </div>
            <div className="home-profile-shortcuts">
              <button onClick={() => navigate('network')}><Users size={16}/><span>My Network</span><strong>{acceptedConnections.length}</strong></button>
              <button onClick={() => navigate('events')}><CalendarDays size={16}/><span>Events</span><strong>{upcomingCount}</strong></button>
              <button onClick={() => navigate('companies')}><Building2 size={16}/><span>Companies</span><strong>{companies.length}</strong></button>
              <button onClick={() => navigate('opportunities')}><BriefcaseBusiness size={16}/><span>Business opportunities</span><strong>Explore</strong></button>
              <button onClick={() => navigate('saved')}><Bookmark size={16}/><span>Saved items</span></button>
            </div>
          </section>
          <section className="home-left-card">
            <div className="home-left-card-heading"><strong>Your organisations</strong><button onClick={() => navigate('companies')}>See all</button></div>
            {companies.slice(0, 3).map((company) => (
              <button className="home-organisation-row" key={company.id} onClick={() => { setSelectedCompanyId(company.id); navigate('companies'); }}>
                <span className="home-organisation-mark">{initialsFromName(company.name)}</span>
                <span><strong>{company.name}</strong><small>{company.industry}</small></span>
                <ChevronRight size={14}/>
              </button>
            ))}
            {companies.length === 0 && <p className="home-left-empty">Your organisation pages will appear here.</p>}
            <button className="home-create-organisation" onClick={openCompanyCreate}><Plus size={14}/> Create an organisation</button>
          </section>
          <div className="home-left-footer">About · Accessibility · Help · Privacy<br/><span>© 2026 Network · Your world, connected</span></div>
        </aside>

        <section className="home-center-column">
          <div className="home-welcome-strip">
            <div><span className="home-welcome-eyebrow">YOUR GLOBAL NETWORK</span><h1>Good morning, {profile.name.split(' ')[0]}</h1><p>Discover professionals, share ideas and keep every event connection in one place.</p></div>
            <div className="home-welcome-actions"><button className="button button-outline" onClick={() => navigate('opportunities')}>Find business opportunities <BriefcaseBusiness size={15}/></button><button className="button button-secondary" onClick={() => navigate('discover')}>Find people <ArrowRight size={15}/></button></div>
          </div>
          <div className="composer-card">
            <div className="composer-top"><Avatar initials={profile.initials} tone={profile.tone} size="md" image={profile.avatarUrl}/><button className="composer-input" onClick={() => setModal('compose')}>Start a post</button></div>
            <div className="composer-tools">
              <button onClick={() => { setPostType('Video'); setPostDraft(''); setPostTitle(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setPostAsCompanyId(null); setModal('compose'); }}><Video size={17} className="tool-green"/> Video</button>
              <button onClick={() => { setPostType('Photo'); setPostDraft(''); setPostTitle(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setPostAsCompanyId(null); setModal('compose'); }}><ImageIcon size={17} className="tool-blue"/> Photo</button>
              <button onClick={openEventCreate}><CalendarPlus size={17} className="tool-orange"/> Event</button>
              <button onClick={() => { setPostType('Article'); setPostDraft(''); setPostTitle(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setPostAsCompanyId(null); setModal('compose'); }}><BookOpen size={16}/> Write article</button>
            </div>
          </div>

          <div className="feed-heading home-feed-heading">
            <div><h2>Network updates</h2><span>Ideas and conversations from your community</span></div>
            <div className="home-feed-controls">
              <div className="home-feed-tabs" role="tablist" aria-label="Home feed">
                <button role="tab" aria-selected={homeFeedTab === 'for-you'} className={homeFeedTab === 'for-you' ? 'active' : ''} onClick={() => setHomeFeedTab('for-you')}>For you</button>
                <button role="tab" aria-selected={homeFeedTab === 'following'} className={homeFeedTab === 'following' ? 'active' : ''} onClick={() => setHomeFeedTab('following')}>Following</button>
              </div>
              <label className="home-sort-control"><span>Sort by</span><select className="sort-button" value={feedSort} onChange={(event) => setFeedSort(event.target.value as typeof feedSort)} aria-label="Sort network updates"><option value="relevant">Recommended</option><option value="newest">Newest</option><option value="popular">Top</option></select></label>
            </div>
          </div>
          {homePosts.length > 0 ? homePosts.map((post) => <PostCard key={post.id} post={post} liked={likedPosts.includes(post.id)} saved={savedPosts.includes(post.id)} canPromote={canPromotePost(post)} commentCount={post.comments + (commentsByPost[post.id]?.length || 0)} onLike={() => toggleLike(post.id)} onSave={() => toggleSave(post.id)} onPromote={() => openPromote(post)} onComment={() => openComments(post)} onShare={() => void sharePost(post)} onReport={() => reportPost(post.id)} />) : (
            <div className="home-feed-empty"><Users size={25}/><strong>{homeFeedTab === 'following' ? 'Your following feed is ready for more people' : 'No updates to show yet'}</strong><p>{homeFeedTab === 'following' ? 'Follow professionals and organisations to see their updates here.' : 'Connect with professionals and explore the Content Hub to build your feed.'}</p><button className="button button-primary" onClick={() => navigate(homeFeedTab === 'following' ? 'discover' : 'content')}>{homeFeedTab === 'following' ? 'Discover people' : 'Explore content'} <ArrowRight size={14}/></button></div>
          )}
        </section>

        <aside className="right-rail home-right-rail">
          <div className="rail-card">
            <div className="rail-title"><h3>People to meet</h3><button onClick={() => navigate('discover')}>See all</button></div>
            {people.slice(0, 3).map((person) => <div className="rail-person" key={person.id}><Avatar initials={person.initials} tone={person.tone} size="sm"/><div className="rail-person-info"><strong>{person.name}</strong><span>{person.role}</span></div><button className="rail-add" onClick={() => toggleConnect(person.id)} aria-label={`Connect with ${person.name}`}><Plus size={16}/></button></div>)}
          </div>
          <div className="rail-card event-rail-card"><div className="rail-title"><h3>Upcoming events</h3><button onClick={() => navigate('events')}>Explore</button></div>{eventList.slice(0, 3).map((event) => <div className="rail-event" key={event.id}><div className="rail-event-date"><strong>{event.day}</strong><span>{event.month}</span></div><div><strong>{event.title}</strong><span><MapPin size={12}/> {event.location}</span></div></div>)}</div>
          <div className="rail-promo"><div className="promo-icon"><Megaphone size={17}/></div><strong>Promote your expertise</strong><p>Reach relevant professional audiences with your content.</p><button onClick={() => navigate('promote')}>Explore promotion <ArrowUpRight size={14}/></button></div>
          <div className="rail-footer">About · Help · Privacy · Terms<br/><span>© 2026 Network. Your world, connected.</span></div>
        </aside>
      </div>
    );
  };

  const renderNetwork = () => {
    const q = networkSearch.trim().toLowerCase();
    const matches = (person: Person) => !q || `${person.name} ${person.role} ${person.company} ${person.location} ${person.industry} ${person.purpose}`.toLowerCase().includes(q);
    const sharedMode = hasSharedNetworkSession();
    if (!sharedMode) return (
      <>
        <SectionTitle eyebrow="YOUR PROFESSIONAL CIRCLE" title="My Network" description="Manage your connections, respond to invitations and build business relationships." />
        <section className="network-activation-panel">
          <div className="network-activation-icon"><Users size={26}/></div>
          <div className="network-activation-copy">
            <span className="eyebrow">ONE NETWORK ACCOUNT</span>
            <h2>Activate connections for this profile</h2>
            <p>Your current profile is saved on this browser. Connect it once to your NETWORK account so connection requests are delivered to the right person and appear here on any browser using the same NETWORK service.</p>
            <button className="button button-primary" onClick={() => openGlobalAccountLink()}><UserCheck size={16}/> Connect this existing profile</button>
          </div>
        </section>
        <div className="network-demo-note"><ShieldCheck size={15}/> No requests are sent or received in local preview mode. Once this profile is connected, Discover, My Network and Messages use the same account identity.</div>
      </>
    );
    const connectionMembers = sharedConnectionMembers.map(sharedMemberToPerson).filter(matches);
    const receivedMembers = sharedReceivedRequests.map((request) => sharedMemberToPerson(request.member)).filter(matches);
    const sentMembers = sharedSentRequests.map((request) => sharedMemberToPerson(request.member)).filter(matches);
    const suggestionMembers = sharedSuggestedMembers.map(sharedMemberToPerson).filter(matches);
    const countFor = (tab: typeof networkTab) => ({ connections: connectionMembers.length, received: receivedMembers.length, sent: sentMembers.length, suggestions: suggestionMembers.length })[tab];
    const activeMembers = networkTab === 'connections' ? connectionMembers : networkTab === 'received' ? receivedMembers : networkTab === 'sent' ? sentMembers : suggestionMembers;
    return (
      <>
        <SectionTitle eyebrow="YOUR PROFESSIONAL CIRCLE" title="My Network" description="Manage your connections, respond to invitations and grow your professional circle." action={<button className="button button-primary" onClick={() => navigate('discover')}><UserPlus size={16}/> Find people</button>} />
        {sharedMode && sharedConnectionError && <div className="discovery-note"><AlertTriangle size={16}/><span>{sharedConnectionError}</span><button className="button button-outline button-small" onClick={() => void refreshSharedConnectionData()}>Retry</button></div>}
        <div className="network-summary-grid">
          <button className={`network-summary-card ${networkTab === 'connections' ? 'is-selected' : ''}`} onClick={() => setNetworkTab('connections')}><span className="network-summary-icon"><Users size={18}/></span><span><strong>{connectionMembers.length}</strong><small>Connections</small></span></button>
          <button className={`network-summary-card ${networkTab === 'received' ? 'is-selected' : ''}`} onClick={() => setNetworkTab('received')}><span className="network-summary-icon"><UserCheck size={18}/></span><span><strong>{receivedMembers.length}</strong><small>Received requests</small></span>{receivedMembers.length > 0 && <i className="network-count-dot"/>}</button>
          <button className={`network-summary-card ${networkTab === 'sent' ? 'is-selected' : ''}`} onClick={() => setNetworkTab('sent')}><span className="network-summary-icon"><Send size={18}/></span><span><strong>{sentMembers.length}</strong><small>Sent requests</small></span></button>
        </div>
        <div className="network-toolbar">
          <div className="network-search"><Search size={16}/><input value={networkSearch} onChange={(event) => setNetworkSearch(event.target.value)} placeholder="Search your network" /></div>
          <button className="button button-outline" onClick={() => { setNetworkSearch(''); setNetworkTab('suggestions'); navigate('network'); }}><Compass size={15}/> Discover more</button>
          {sharedMode && <button className="button button-outline" disabled={sharedConnectionLoading} onClick={() => void refreshSharedConnectionData()}><RefreshCw size={14}/> Refresh</button>}
        </div>
        <div className="network-tabs" role="tablist" aria-label="Network categories">
          {([{key:'connections',label:'Connections'},{key:'received',label:'Received'},{key:'sent',label:'Sent'},{key:'suggestions',label:'Suggestions'}] as const).map((tab) => <button key={tab.key} role="tab" aria-selected={networkTab === tab.key} className={`network-tab ${networkTab === tab.key ? 'active' : ''}`} onClick={() => setNetworkTab(tab.key)}>{tab.label}<span>{countFor(tab.key)}</span></button>)}
        </div>
        {sharedMode && sharedConnectionLoading && activeMembers.length === 0 ? <div className="empty-state network-empty"><RefreshCw size={26}/><h3>Loading your network…</h3><p>Checking live connection requests and accepted connections.</p></div> : activeMembers.length > 0 ? <div className="network-member-list">{activeMembers.map((person) => (
          <article className="network-member-card" key={person.id}>
            <button className="network-member-identity" onClick={() => { setSelectedPerson(person); setSelectedSharedMemberId(sharedMode ? person.id : null); setModal('person'); }}><Avatar initials={person.initials} tone={person.tone} size="lg"/><span><strong>{person.name} {person.verified && <ShieldCheck size={14} className="verified-icon"/>}</strong><small>{person.role} at {person.company}</small><em><MapPin size={12}/>{person.location} · {person.industry}</em><small className="network-member-purpose">{person.purpose}</small></span></button>
            <div className="network-member-actions">
              {networkTab === 'received' ? <><button className="button button-primary button-small" onClick={() => void acceptIncomingRequest(person.id)}><Check size={14}/> Accept</button><button className="button button-outline button-small" onClick={() => void declineIncomingRequest(person.id)}>Decline</button></> : networkTab === 'sent' ? <button className="button button-outline button-small" onClick={() => void toggleConnect(person.id)}>Withdraw</button> : networkTab === 'connections' ? <><button className="button button-outline button-small" onClick={() => openMessageForPerson(person.id)}><MessageCircle size={14}/> Message</button><button className="icon-button subtle" title="Remove connection" onClick={() => void removeConnection(person.id)}><UserX size={16}/></button></> : <><button className="button button-primary button-small" onClick={() => void toggleConnect(person.id)}><UserPlus size={14}/> Connect</button></>}
            </div>
          </article>
        ))}</div> : <div className="empty-state network-empty"><Users size={30}/><h3>{sharedMode ? (sharedConnectionLoading ? 'Loading your network…' : networkTab === 'connections' ? 'Your network starts here' : networkTab === 'received' ? 'No pending invitations' : networkTab === 'sent' ? 'No sent requests' : 'No more member suggestions') : networkTab === 'connections' ? 'Your network starts here' : networkTab === 'received' ? 'No pending invitations' : networkTab === 'sent' ? 'No sent requests' : 'No more suggestions'}</h3><p>{sharedMode ? (networkTab === 'received' ? 'When another member sends you a request, it will appear here. Accepting it connects both accounts.' : networkTab === 'sent' ? 'Requests you send appear here until they are accepted or withdrawn.' : 'Discover a live member and send a connection request to start building your business network.') : 'Connect your existing profile to your NETWORK account once. Then requests sent by other members will appear here and sync across browsers.'}</p><button className="button button-primary" onClick={() => navigate('discover')}>Discover people <ArrowRight size={15}/></button></div>}
        <div className="network-demo-note"><ShieldCheck size={15}/>{sharedMode ? 'Live NETWORK connections are stored on the shared server. Requests appear in the recipient’s Received tab; accepting creates the connection for both members.' : 'Local demo mode is not cross-device. Activate your NETWORK account to send and receive real connection requests. Sample profiles are previews and cannot receive live invitations.'}</div>
      </>
    );
  };

  const renderDiscover = () => {
    const query = search.trim().toLowerCase();
    const linkedGlobalProfileId = currentGlobalProfileId();
    const sharedPeople: Person[] = (directorySearchResults?.people || []).filter((item) => item.id !== linkedGlobalProfileId).map((item) => ({
      id: item.id, name: item.name, role: item.headline || 'Professional', company: item.company || 'Independent',
      location: item.location || 'Location not added', industry: item.industry || 'Business',
      initials: initialsFromName(item.name), tone: 'mint', mutual: 0,
      purpose: item.about || 'Member of the shared business network',
    }));
    const localAccountPeople: Person[] = hasSharedNetworkSession() ? [] : [
      ...localAccounts.filter((account) => account.id !== activeAccountId).map((account) => ({
        id: `local-${account.id}`, name: account.profile.name, role: account.profile.role, company: account.profile.company,
        location: account.profile.location, industry: account.profile.industry, initials: account.profile.initials,
        tone: account.profile.tone, mutual: 0,
        purpose: account.profile.about || `Offers: ${account.profile.offers.join(', ')} · Looking for: ${account.profile.lookingFor.join(', ')}`,
      })),
    ];
    const matchesPerson = (person: Person) => !query || `${person.name} ${person.role} ${person.company} ${person.location} ${person.industry} ${person.purpose}`.toLowerCase().includes(query);
    const personMap = new Map<string, Person>();
    const localPreviewPeople = hasSharedNetworkSession() ? [] : people.filter(matchesPerson);
    [...localPreviewPeople, ...localAccountPeople.filter(matchesPerson), ...sharedPeople].forEach((person) => personMap.set(person.id, person));
    const searchPeople = [...personMap.values()];
    const sharedPersonIds = new Set(sharedPeople.map((person) => person.id));
    const searchEvents = [
      ...eventList.filter((event) => {
        const isOwner = event.createdBy === profile.name || (sharedEventMode && (event as SharedEventRecord).viewerIsOwner === true);
        const isJoined = joinedEvents.includes(event.id) || eventRegistrations.some((registration) => registration.eventId === event.id && registration.attendeeAccountId === eventViewerAccountId && registration.status !== 'Cancelled');
        const status = organizerEventMeta.find((meta) => meta.eventId === event.id)?.status || (event as SharedEventRecord).status || 'Published';
        const discoverable = (status === 'Published' || isOwner || isJoined) && (!event.audience || event.audience === 'Public' || isOwner || isJoined);
        return discoverable && (!query || `${event.title} ${event.category} ${event.location} ${event.host} ${event.description || ''}`.toLowerCase().includes(query));
      }),
      ...((directorySearchResults?.events || []) as unknown as EventItem[]),
    ].filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index);
    const sharedCompanies: CompanyProfile[] = (directorySearchResults?.companies || []).map((item) => ({
      ...item, verificationStatus: item.verificationStatus as CompanyVerificationStatus, contactEmail: '',
      team: [], viewerIsOwner: false, isFollowing: false,
    }));
    const companyMap = new Map<string, CompanyProfile>();
    [...discoverableCompanies.filter((company) => !query || `${company.name} ${company.tagline} ${company.industry} ${company.headquarters} ${company.about}`.toLowerCase().includes(query)), ...sharedCompanies].forEach((company) => companyMap.set(company.id, company));
    const searchCompanies = [...companyMap.values()];
    const localOpportunities = networkApi.storage.readPublicArray<B2BSearchItem>('network-b2b-opportunities-v1', []).filter((item) => item.status !== 'Closed' && (!query || `${item.title} ${item.description} ${item.kind} ${item.company} ${item.category} ${item.location} ${item.targetMarket} ${item.ownerName}`.toLowerCase().includes(query)));
    const sharedOpportunities = (directorySearchResults?.opportunities || []) as B2BSearchItem[];
    const opportunityMap = new Map<string, B2BSearchItem>();
    [...localOpportunities, ...sharedOpportunities].forEach((item) => opportunityMap.set(item.id, item));
    const searchOpportunities = [...opportunityMap.values()];
    const totalResults = searchPeople.length + searchEvents.length + searchCompanies.length + searchOpportunities.length;
    const sharedResultCount = (directorySearchResults?.counts.people || 0) + (directorySearchResults?.counts.companies || 0) + (directorySearchResults?.counts.events || 0) + (directorySearchResults?.counts.opportunities || 0);

    if (query) {
      return <>
        <SectionTitle eyebrow="GLOBAL NETWORK SEARCH" title="Search results" description={`Results for “${search.trim()}” across shared people, companies, suppliers, events and business opportunities.`} action={<button className="button button-outline" onClick={() => setSearch('')}><XCircle size={15}/> Clear search</button>} />
        <div className="global-search-counts">
          <div><Users size={16}/><strong>{searchPeople.length}</strong><span>People</span></div>
          <div><CalendarDays size={16}/><strong>{searchEvents.length}</strong><span>Events</span></div>
          <div><Building2 size={16}/><strong>{searchCompanies.length}</strong><span>Companies</span></div>
          <div><BriefcaseBusiness size={16}/><strong>{searchOpportunities.length}</strong><span>Opportunities</span></div>
        </div>
        {directorySearchStatus === 'loading' && <div className="b2b-data-mode"><span className="b2b-data-mode-indicator"/><div><strong>Searching the global directory…</strong><small>Looking across shared member profiles, companies, events and business opportunities.</small></div></div>}
        {totalResults === 0 ? <div className="empty-state"><Search size={30}/><h3>{directorySearchStatus === 'loading' ? 'Searching…' : 'No matching results'}</h3><p>{directorySearchStatus === 'error' ? 'The shared directory could not be reached. Check that the NETWORK API is running, then try again.' : 'Try another search, or make your existing profile searchable across browsers from My Profile.'}</p><button className="button button-outline button-small" onClick={() => hasSharedNetworkSession() ? void syncCurrentProfileToGlobalNetwork() : openGlobalAccountLink()}>{hasSharedNetworkSession() ? 'Sync my profile' : 'Make my profile searchable'} <ArrowRight size={14}/></button></div> : <div className="global-search-results">
          {searchPeople.length > 0 && <section className="global-search-section"><div className="global-search-section-head"><h2>People</h2><span>{searchPeople.length} matches{directorySearchResults?.counts.people ? ` · ${directorySearchResults.counts.people} shared` : ''}</span></div><div className="people-grid">{searchPeople.map((person) => {
            const isShared = sharedPersonIds.has(person.id);
            const isDemo = !isShared;
            return <PersonCard key={person.id} person={person} connectionState={isShared ? connectionStateFor(person.id) : 'none'}
              onConnect={() => isShared ? void toggleConnect(person.id) : showToast('This is a demo preview, not a registered member. Search for an active NETWORK member to connect.')}
              onMessage={() => { if (isShared) { if (hasSharedNetworkSession()) { showToast('Shared messaging is available from the member workspace.'); navigate('shared'); } else openGlobalAccountLink(); } else showToast('This is a demo preview, not an online member account.'); }}
              onProfile={() => openSearchPerson(person, isShared)} preview={isDemo} />;
          })}</div></section>}
          {searchEvents.length > 0 && <section className="global-search-section"><div className="global-search-section-head"><h2>Events</h2><span>{searchEvents.length} matches</span></div><div className="events-grid">{searchEvents.map((event) => <EventCard key={event.id} event={event} joined={joinedEvents.includes(event.id)} onJoin={() => { if ((directorySearchResults?.events || []).some((item) => item.id === event.id)) { if (!hasSharedNetworkSession()) { showToast('Sign in through Shared Network to register for this shared event.'); navigate('shared'); } else navigate('events'); } else toggleJoin(event.id); }} onOpen={() => { if ((directorySearchResults?.events || []).some((item) => item.id === event.id)) navigate('events'); else { setSelectedEvent(event); setModal('event-details'); } }} />)}</div></section>}
          {searchCompanies.length > 0 && <section className="global-search-section"><div className="global-search-section-head"><h2>Companies & organisations</h2><span>{searchCompanies.length} matches</span></div><div className="global-search-company-grid">{searchCompanies.map((company) => <article className="global-search-company-card" key={company.id}><div className="global-search-company-logo">{company.logoUrl ? <img src={company.logoUrl} alt={`${company.name} logo`}/> : initialsFromName(company.name)}</div><div className="global-search-company-copy"><strong>{company.name} {company.verificationStatus === 'verified' && <BadgeCheck size={14}/>}</strong><span>{company.industry} · {company.headquarters}</span><small>{company.tagline}</small></div><div className="global-search-company-actions"><button className="button button-outline button-small" onClick={() => openSearchCompany(company)}>View profile</button></div></article>)}</div></section>}
          {searchOpportunities.length > 0 && <section className="global-search-section"><div className="global-search-section-head"><h2>Business opportunities</h2><span>{searchOpportunities.length} matches</span></div><div className="global-search-opportunity-list">{searchOpportunities.slice(0, 8).map((item) => <article className="global-search-opportunity-row" key={item.id}><div className="global-search-opportunity-icon"><BriefcaseBusiness size={17}/></div><div><strong>{item.title}</strong><span>{item.kind} · {item.company} · {item.location}</span><small>{item.targetMarket} · {item.category}</small></div><button className="button button-outline button-small" onClick={() => { setSearch(item.title); navigate('opportunities'); }}>View opportunity <ArrowRight size={13}/></button></article>)}</div><button className="text-button" onClick={() => navigate('opportunities')}>Open all business opportunities <ArrowRight size={14}/></button></section>}
        </div>}
        {directorySearchStatus === 'error' && <div className="discovery-note"><AlertTriangle size={16}/><span>Shared directory error: {directorySearchError}. Local demo results are still available where applicable.</span><button className="button button-outline button-small" onClick={() => { setDirectorySearchStatus('idle'); searchSharedDirectory(search.trim(), 15).then((result) => { setDirectorySearchResults(result); setDirectorySearchStatus('ready'); setDirectorySearchError(''); }).catch((error) => { setDirectorySearchError(error instanceof Error ? error.message : 'Search failed.'); setDirectorySearchStatus('error'); }); }}>Retry</button></div>}
        {directorySearchStatus === 'ready' && <div className="discovery-note"><Sparkles size={16}/><span>Live directory search: {sharedResultCount} shared records matched. Only registered NETWORK members can receive connection requests.</span></div>}
      </>;
    }
    const suggestedSharedPeople = sharedPeople;
    return <>
      <SectionTitle eyebrow="GROW YOUR NETWORK" title="Discover people" description="Meet professionals who share your interests or complement what you're looking for." action={<button className="button button-outline" onClick={() => { setDiscoveryFilter('Open to connect'); showToast('Showing members who are open to networking.'); }}><SlidersHorizontal size={16} /> Open to connect</button>} />
      <div className="discover-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people, companies, suppliers, products and opportunities" aria-label="Search business network" /></div>
      <div className="filter-chips">{['Recommended', 'Technology', 'Open to connect', 'Most mutuals'].map((filter) => <button key={filter} className={`filter-chip ${discoveryFilter === filter ? 'active' : ''}`} onClick={() => setDiscoveryFilter(filter)}>{filter}</button>)}</div>
      {suggestedSharedPeople.length > 0 && <section className="global-search-section"><div className="global-search-section-head"><h2>Professionals on the shared network</h2><span>{suggestedSharedPeople.length} profiles</span></div><div className="people-grid">{suggestedSharedPeople.map((person) => <PersonCard key={person.id} person={person} connectionState="none" onConnect={() => void connectSharedSearchPerson(person.id)} onMessage={() => { showToast('Open Shared Network → Messages to contact this member.'); navigate('shared'); }} onProfile={() => openSearchPerson(person, true)} />)}</div></section>}
      {!hasSharedNetworkSession() && <div className="people-grid">{filteredPeople.map((person) => <PersonCard key={person.id} person={person} connectionState="none" preview onConnect={() => showToast('This is a demo preview, not a registered member. Search for an active NETWORK member to connect.')} onMessage={() => showToast('This is a demo preview, not an online member account.')} onProfile={() => openSearchPerson(person, false)} />)}</div>}
      {hasSharedNetworkSession() && suggestedSharedPeople.length === 0 && <div className="empty-state"><Search size={30} /><h3>No other members yet</h3><p>Your profile is live. Other people will appear here when they join NETWORK and make their profiles discoverable.</p></div>}
      {!hasSharedNetworkSession() && filteredPeople.length === 0 && <div className="empty-state"><Search size={30} /><h3>No demo previews match</h3><p>Search the global directory for real members, or connect your existing profile to use live networking.</p><button className="button button-primary" onClick={() => openGlobalAccountLink()}>Connect existing profile</button></div>}
      <div className="discovery-note"><Sparkles size={16} /><span>Recommendations are demo data for now. Matching will use member-selected interests, professional details and networking intent.</span></div>
    </>;
  };

  const nearbyDistanceKm: Record<string, number> = { p9: 1.2, p10: 2.4, p11: 4.8, p12: 7.6, p13: 12.3 };
  const nearbyPurposes: Record<string, string> = { p9: 'Coffee chat', p10: 'Business partnerships', p11: 'Knowledge sharing', p12: 'Creative collaboration', p13: 'Mentorship' };
  const nearbyAvailableIds = ['p9', 'p10', 'p11', 'p13'];
  const nearbyMatches = people.filter((person) => {
    if (!['p9', 'p10', 'p11', 'p12', 'p13'].includes(person.id)) return false;
    const distance = nearbyDistanceKm[person.id] || 0;
    const city = nearbyLocation.split(',')[0].trim().toLowerCase();
    const matchesCity = !city || person.location.toLowerCase().includes(city);
    const matchesDistance = distance <= nearbyRadius;
    const matchesIndustry = nearbyIndustry === 'All industries' || person.industry === nearbyIndustry;
    const purpose = nearbyPurposes[person.id] || '';
    const matchesIntent = nearbyIntent === 'Any purpose' || purpose === nearbyIntent;
    const matchesSearch = !nearbySearch.trim() || `${person.name} ${person.role} ${person.company} ${person.industry} ${person.purpose}`.toLowerCase().includes(nearbySearch.trim().toLowerCase());
    return matchesCity && matchesDistance && matchesIndustry && matchesIntent && matchesSearch;
  }).sort((a, b) => (nearbyDistanceKm[a.id] || 0) - (nearbyDistanceKm[b.id] || 0));
  const requestDeviceLocation = () => {
    if (!navigator.geolocation) { setDeviceLocationStatus('unsupported'); showToast('This browser does not support location access. You can enter your area manually.'); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(2);
        const longitude = position.coords.longitude.toFixed(2);
        setDeviceAreaLabel(`Approximate device area detected (${latitude}, ${longitude})`);
        setDeviceLocationStatus('granted');
        showToast('Location permission granted. Coordinates stay on this device in this demo.');
      },
      () => { setDeviceLocationStatus('denied'); showToast('Location access was not granted. You can still enter your area manually.'); },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };
  const sendNearbyInvite = (personId: string) => {
    if (acceptedConnections.includes(personId)) { openMessageForPerson(personId); return; }
    if (incomingRequests.includes(personId)) { acceptIncomingRequest(personId); return; }
    if (nearbyInvites.includes(personId)) {
      setNearbyInvites((current) => current.filter((id) => id !== personId));
      setConnectedPeople((current) => current.filter((id) => id !== personId));
      showToast('Nearby invitation withdrawn.');
      return;
    }
    if (!nearbyAllowInvites) { showToast('Nearby invitations are turned off in your preferences.'); return; }
    setNearbyInvites((current) => [...current, personId]);
    setConnectedPeople((current) => current.includes(personId) ? current : [...current, personId]);
    showToast('Networking invitation sent in this browser demo.');
  };

  const renderNearby = () => (
    <>
      <SectionTitle eyebrow="NETWORK IN THE MOMENT" title="Nearby networking" description="Discover professionals around your area, choose how you want to meet and control exactly when you are visible." action={<button className="button button-outline" onClick={() => { setNearbySearch(''); setNearbyIndustry('All industries'); setNearbyIntent('Any purpose'); setNearbyRadius(10); showToast('Nearby filters reset.'); }}><Filter size={15}/> Reset filters</button>} />
      <div className={`nearby-control-card nearby-control-card-v2 ${nearbyEnabled ? 'nearby-is-enabled' : ''}`}>
        <div className="nearby-control-main"><div className="nearby-icon"><Radio size={22} /></div><div><h3>{nearbyEnabled ? 'You are open to networking' : 'Make yourself discoverable'}</h3><p>{nearbyEnabled ? (nearbyShareApproximate ? 'Your approximate area is visible and members can send you networking invitations.' : 'You can appear in nearby discovery without displaying your area.') : 'Turn on availability when you are comfortable meeting professionals nearby.'}</p></div></div>
        <button className={`toggle-switch ${nearbyEnabled ? 'toggle-on' : ''}`} role="switch" aria-checked={nearbyEnabled} onClick={() => { setNearbyEnabled((value) => !value); showToast(!nearbyEnabled ? 'Nearby visibility enabled in this browser demo.' : 'Nearby visibility paused. You are hidden from nearby discovery.'); }} aria-label="Toggle nearby visibility"><span /></button>
        <div className="nearby-status"><span className={`status-dot ${nearbyEnabled ? 'status-active' : ''}`} /> <strong>{nearbyEnabled ? 'Visible' : 'Hidden'}</strong><span>{nearbyEnabled ? 'Your availability is on' : 'Only you can see your nearby settings'}</span></div>
        <div className="nearby-availability-options">
          <label><span>My networking intent</span><select value={nearbyIntent} onChange={(event) => setNearbyIntent(event.target.value)}><option>Any purpose</option><option>Coffee chat</option><option>Business partnerships</option><option>Knowledge sharing</option><option>Creative collaboration</option><option>Mentorship</option></select></label>
          <label className="nearby-check-option"><input type="checkbox" checked={nearbyAllowInvites} onChange={(event) => setNearbyAllowInvites(event.target.checked)}/><span>Allow nearby invitations</span></label>
          <label className="nearby-check-option"><input type="checkbox" checked={nearbyShareApproximate} onChange={(event) => setNearbyShareApproximate(event.target.checked)}/><span>Show approximate area only</span></label>
        </div>
      </div>
      <div className="nearby-filter-panel">
        <div className="nearby-filter-heading"><div><strong>Find professionals around you</strong><small>Choose an area and refine the people shown below.</small></div><span className="nearby-demo-tag">DEMO DIRECTORY</span></div>
        <div className="nearby-filter-grid">
          <label className="nearby-filter-field nearby-location-field"><span>Area</span><div className="nearby-location-input"><MapPin size={16}/><input value={nearbyLocation} onChange={(event) => setNearbyLocation(event.target.value)} onBlur={() => { if (!nearbyLocation.trim()) setNearbyLocation(profile.location || 'Patna, India'); }} placeholder="City, country"/><button type="button" onClick={requestDeviceLocation} title="Use device location"><LocateFixed size={16}/></button></div></label>
          <label className="nearby-filter-field"><span>Distance</span><select value={nearbyRadius} onChange={(event) => setNearbyRadius(Number(event.target.value))}><option value={2}>Within 2 km</option><option value={5}>Within 5 km</option><option value={10}>Within 10 km</option><option value={25}>Within 25 km</option><option value={50}>Within 50 km</option></select></label>
          <label className="nearby-filter-field"><span>Industry</span><select value={nearbyIndustry} onChange={(event) => setNearbyIndustry(event.target.value)}><option>All industries</option><option>Entrepreneurship</option><option>Technology</option><option>Business Services</option><option>Product & Design</option><option>Marketing</option></select></label>
          <label className="nearby-filter-field nearby-search-field"><span>Search people</span><div className="nearby-location-input"><Search size={15}/><input value={nearbySearch} onChange={(event) => setNearbySearch(event.target.value)} placeholder="Name, role or company"/></div></label>
        </div>
        {deviceLocationStatus === 'granted' && <div className="nearby-device-status"><LocateFixed size={14}/><span>{deviceAreaLabel}. This demo does not reverse-geocode or upload coordinates; enter your city in the Area field to filter sample profiles.</span></div>}
        {deviceLocationStatus === 'denied' && <div className="nearby-device-status"><ShieldCheck size={14}/><span>Device location was not granted. Manual area selection is still available.</span></div>}
        {deviceLocationStatus === 'unsupported' && <div className="nearby-device-status"><ShieldCheck size={14}/><span>Device location is unavailable in this browser. Use the area field instead.</span></div>}
      </div>
      <div className="nearby-content-grid nearby-content-grid-v2">
        <div className="nearby-map-panel"><div className="map-panel-heading"><div className="map-top-label"><MapPinned size={15}/> Approximate discovery area</div><span>{nearbyShareApproximate ? (nearbyLocation || 'Choose an area') : 'Area hidden from other members'}</span></div><div className="map-visual"><div className="map-grid-lines"/><div className="map-road road-a"/><div className="map-road road-b"/><div className="map-road road-c"/><div className="map-water"/><div className="map-you"><span>YOU</span></div><div className="map-pin pin-a"><Avatar initials="AS" tone="rose" size="sm"/></div><div className="map-pin pin-b"><Avatar initials="VK" tone="blue" size="sm"/></div><div className="map-pin pin-c"><Avatar initials="SQ" tone="lavender" size="sm"/></div><div className="map-radius"/></div><div className="map-caption"><ShieldCheck size={14}/> Illustrative map only. Nearby profiles below are sample data, not live users.</div></div>
        <div className="nearby-people-panel nearby-directory-panel"><div className="rail-title"><div><h3>People nearby</h3><span className="tiny-muted">{nearbyMatches.length} sample {nearbyMatches.length === 1 ? 'member' : 'members'} found</span></div><span className="nearby-online-indicator"><i/> Open now</span></div>
          {nearbyMatches.length ? nearbyMatches.map((person) => {
            const distance = nearbyDistanceKm[person.id] || 0;
            const connected = acceptedConnections.includes(person.id);
            const incoming = incomingRequests.includes(person.id);
            const invited = nearbyInvites.includes(person.id) || connectedPeople.includes(person.id);
            const isAvailable = nearbyAvailableIds.includes(person.id);
            return <article className="nearby-person nearby-person-card" key={person.id}><Avatar initials={person.initials} tone={person.tone} size="md" online={isAvailable}/><div className="nearby-person-info"><div className="nearby-person-name-row"><strong>{person.name}</strong>{person.verified && <ShieldCheck size={13}/>}</div><span>{person.role} · {person.company}</span><small><MapPin size={11}/> {distance.toFixed(1)} km away · {person.location}</small><div className="nearby-person-tags"><span>{nearbyPurposes[person.id]}</span><span>{person.industry}</span></div></div><div className="nearby-person-actions">{connected ? <button className="button button-outline button-small" onClick={() => openMessageForPerson(person.id)}><MessageCircle size={13}/> Message</button> : incoming ? <button className="button button-primary button-small" onClick={() => acceptIncomingRequest(person.id)}><Check size={13}/> Accept</button> : invited ? <button className="button button-outline button-small" onClick={() => sendNearbyInvite(person.id)}><Clock3 size={13}/> Invite sent</button> : <button className="button button-primary button-small" onClick={() => sendNearbyInvite(person.id)}><UserPlus size={13}/> Say hello</button>}</div></article>;
          }) : <div className="nearby-no-results"><MapPin size={23}/><strong>No sample members match these filters</strong><span>Try Patna, India, a wider distance or another industry. Live nearby discovery will be connected when the shared backend is ready.</span></div>}
        </div>
      </div>
      <div className="privacy-note nearby-privacy-note"><ShieldCheck size={18}/><div><strong>Your location, your choice</strong><p>Nearby availability is off until you enable it. Your browser location is requested only when you click the location button. The demo keeps that result on this device and does not share coordinates with other members.</p></div></div>
    </>
  );

  const renderEvents = () => (
    <>
      <SectionTitle eyebrow="MEET BEYOND THE SCREEN" title="Events & communities" description="Discover gatherings, meet attendees and keep every connection after the event ends." action={<button className="button button-primary" onClick={openEventCreate}><Plus size={16} /> Create event</button>} />
      {sharedEventMode ? <div className="b2b-data-mode is-shared"><span className="b2b-data-mode-indicator"/><div><strong>Shared event workspace</strong><small>Events, tickets and attendee registrations sync through your shared account.</small></div><button className="button button-outline button-small" onClick={() => refreshSharedEventData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Refresh</button></div> : sharedEventError ? <div className="b2b-data-mode is-warning"><span>{sharedEventError}</span><button className="button button-outline button-small" onClick={() => refreshSharedEventData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Retry</button></div> : null}
      <div className="event-feature-banner"><div><span className="eyebrow light-eyebrow">ONE NETWORK · EVERY EVENT</span><h2>Your connections travel with you.</h2><p>Join an event, meet people and keep building relationships long after the doors close.</p><button className="button welcome-button" onClick={() => document.querySelector('.events-search')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Explore the event network <ArrowRight size={15} /></button></div><div className="event-banner-orbit" /></div>
      {eventRegistrations.some((registration) => registration.attendeeAccountId === eventViewerAccountId) && <section className="my-event-registrations"><div className="my-event-registrations-heading"><div><h2>Your registrations & tickets</h2><p>Review your event bookings, ticket categories and confirmation details.</p></div><span>{eventRegistrations.filter((registration) => registration.attendeeAccountId === eventViewerAccountId && registration.status !== 'Cancelled').length} active</span></div><div className="my-event-registration-grid">{eventRegistrations.filter((registration) => registration.attendeeAccountId === eventViewerAccountId).sort((a,b) => b.registeredAt.localeCompare(a.registeredAt)).map((registration) => { const eventItem = eventList.find((item) => item.id === registration.eventId); return <article className="my-event-registration-card" key={registration.id}><div className="my-event-registration-main"><span className={`my-event-registration-status ${registration.status === 'Cancelled' ? 'is-cancelled' : 'is-active'}`}>{registration.status}</span><strong>{eventItem?.title || 'Event registration'}</strong><span>{eventItem?.date || new Date(registration.registeredAt).toLocaleDateString()} · {eventItem?.location || 'Event details unavailable'}</span><small>{registration.ticketType} × {registration.quantity} · {registration.confirmationCode}</small></div><div className="my-event-registration-payment"><strong>{registration.totalAmount > 0 ? new Intl.NumberFormat(undefined,{style:'currency',currency:registration.currency,maximumFractionDigits:2}).format(registration.totalAmount) : 'Free'}</strong><span>{registration.paymentStatus}</span><button className="button button-outline button-small" disabled={!eventItem} onClick={() => { if (!eventItem) return; setSelectedEvent(eventItem); setSelectedEventRegistrationId(registration.id); setModal('event-ticket'); }}>View ticket <ArrowRight size={13}/></button></div></article>; })}</div></section>}
      <div className="events-search"><Search size={17}/><input value={eventSearch} onChange={(event) => setEventSearch(event.target.value)} placeholder="Search events by name, industry, host or location"/><span>{filteredEvents.length} events</span></div>
      <div className="event-section-heading"><div><h2>Discover events</h2><p>Events based on your interests and network</p></div><button className="text-button" onClick={() => setEventSearch('')}>Clear search <X size={14}/></button></div>
      {filteredEvents.length ? <div className="events-grid">{filteredEvents.map((event) => <EventCard key={event.id} event={event} joined={joinedEvents.includes(event.id)} onJoin={() => toggleJoin(event.id)} onOpen={() => { setSelectedEvent(event); setModal('event-details'); }} />)}</div> : <div className="empty-state"><CalendarDays size={30}/><h3>No events found</h3><p>Try another search or create an event.</p><button className="button button-primary" onClick={openEventCreate}>Create event</button></div>}
      <div className="event-organiser-cta"><div className="organiser-icon"><Building2 size={21} /></div><div><strong>Organise professional events?</strong><p>Manage attendees, speakers, exhibitors, sponsors and your event community in one workspace.</p></div><button className="button button-outline" onClick={() => navigate('organizer')}>Open organiser workspace <ArrowRight size={15} /></button></div>
    </>
  );

  const renderMessages = () => {
    const getPerson = (conversationId: string) => people.find((person) => person.id === personIdForConversation(conversationId));
    const baseConversations = conversations.map((conversation) => ({ ...conversation, personId: personIdForConversation(conversation.id) }));
    const extraConversations = people
      .filter((person) => chatMessages[conversationIdForPerson(person.id)] && !['p1', 'p2', 'p3'].includes(person.id))
      .map((person) => ({ id: conversationIdForPerson(person.id), name: person.name, initials: person.initials, tone: person.tone, preview: 'Start a conversation', time: 'Now', unread: 0, online: false, personId: person.id }));
    const allConversations = [...baseConversations, ...extraConversations]
      .filter((conversation) => !blockedPeople.includes(conversation.personId) && !deletedConversations.includes(conversation.id));
    const activePerson = getPerson(activeConversation);
    const activeBase = allConversations.find((item) => item.id === activeConversation);
    const active = activeConversation ? (activeBase || (activePerson ? { id: activeConversation, name: activePerson.name, initials: activePerson.initials, tone: activePerson.tone, preview: '', time: '', unread: 0, online: false, personId: activePerson.id } : allConversations[0])) : undefined;
    const filteredConversations = allConversations.filter((conversation) => {
      const isArchived = archivedConversations.includes(conversation.id);
      if (messageTab === 'archived' && !isArchived) return false;
      if (messageTab !== 'archived' && isArchived) return false;
      const messages = chatMessages[conversation.id] || [];
      const lastMessage = messages[messages.length - 1]?.text || conversation.preview;
      return `${conversation.name} ${lastMessage} ${messages.map((message) => message.text).join(' ')}`.toLowerCase().includes(conversationSearch.toLowerCase());
    });
    const activeMessages = chatMessages[activeConversation] || [];
    return (
      <div className={`messages-layout ${mobileConversationOpen ? 'mobile-chat-open' : ''}`}>
        <div className="conversation-list">
          <div className="conversation-header"><div><div className="eyebrow">YOUR NETWORK</div><h1>Messages</h1><p className="message-header-subtitle">Continue conversations and manage message requests.</p></div><button className="icon-button" onClick={() => { setNewMessageSearch(''); setModal('new-message'); }} aria-label="New conversation"><Plus size={19} /></button></div>
          <div className="message-tabs" role="tablist" aria-label="Message folders">
            <button className={messageTab === 'all' ? 'active' : ''} onClick={() => setMessageTab('all')}>All</button>
            <button className={messageTab === 'requests' ? 'active' : ''} onClick={() => setMessageTab('requests')}>Requests {messageRequests.length > 0 && <span>{messageRequests.length}</span>}</button>
            <button className={messageTab === 'archived' ? 'active' : ''} onClick={() => setMessageTab('archived')}>Archived</button>
          </div>
          {messageTab !== 'requests' ? <>
            <div className="message-search"><Search size={15} /><input value={conversationSearch} onChange={(event) => setConversationSearch(event.target.value)} placeholder="Search people or messages" /></div>
            <div className="conversation-items-scroll">{filteredConversations.map((conversation) => {
              const messages = chatMessages[conversation.id] || [];
              const lastMessage = messages[messages.length - 1]?.text || conversation.preview;
              const unread = readConversations.includes(conversation.id) ? 0 : conversation.unread;
              return <button key={conversation.id} className={`conversation-item ${activeConversation === conversation.id ? 'conversation-active' : ''}`} onClick={() => { setActiveConversation(conversation.id); setMobileConversationOpen(true); setReadConversations((current) => current.includes(conversation.id) ? current : [...current, conversation.id]); }}><div className="conversation-avatar-wrap"><Avatar initials={conversation.initials} tone={conversation.tone} size="md" online={conversation.online} /></div><div className="conversation-info"><div className="conversation-name-row"><strong>{conversation.name}</strong><span>{messages.length ? new Date(messages[messages.length - 1].createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : conversation.time}</span></div><p>{lastMessage}</p></div>{unread > 0 && <span className="unread-badge">{unread}</span>}</button>;
            })}{filteredConversations.length === 0 && <div className="message-empty"><MessageCircle size={23}/><strong>{messageTab === 'archived' ? 'No archived conversations' : 'No conversations found'}</strong><span>Start a conversation or adjust your search.</span></div>}</div>
          </> : <div className="message-requests-list">{messageRequests.map((request) => {
            const person = people.find((item) => item.id === request.personId);
            if (!person) return null;
            return <article className="message-request-card" key={request.id}><div className="message-request-head"><Avatar initials={person.initials} tone={person.tone} size="md"/><div><strong>{person.name}</strong><small>{person.role} · {person.company}</small><small>{new Date(request.receivedAt).toLocaleDateString()}</small></div></div><p>{request.text}</p><div className="message-request-actions"><button className="button button-primary button-small" onClick={() => acceptMessageRequest(request)}><CheckCircle2 size={14}/> Accept</button><button className="button button-secondary button-small" onClick={() => declineMessageRequest(request.id)}><XCircle size={14}/> Decline</button><button className="text-button" onClick={() => { setBlockedPeople((current) => [...current, person.id]); declineMessageRequest(request.id); }}>Block</button></div></article>;
          })}{messageRequests.length === 0 && <div className="message-empty"><MessageCircle size={23}/><strong>No message requests</strong><span>New messages from people outside your conversations will appear here.</span></div>}</div>}
        </div>
        <div className="chat-panel">
          {active ? <>
            <div className="chat-header"><button className="mobile-back" onClick={() => setMobileConversationOpen(false)}><ArrowDownLeft size={18} /></button><Avatar initials={active.initials} tone={active.tone} size="sm" online={active.online} /><div className="chat-person-heading"><strong>{active.name}</strong><span>{active.online ? 'Active now' : 'Offline · usually replies later'}</span></div><div className="chat-header-actions"><button className="icon-button" onClick={() => showToast('Voice and video calls will be developed after realtime messaging.')} aria-label="Video call"><Video size={18} /></button><div className="chat-menu-wrap"><button className="icon-button" onClick={() => setChatMenuOpen((open) => !open)} aria-label="Conversation options" aria-expanded={chatMenuOpen}><MoreHorizontal size={19} /></button>{chatMenuOpen && <div className="chat-menu-popover"><button onClick={() => setShowTypingPreview((value) => !value)}><MessageCircle size={14}/>{showTypingPreview ? 'Hide typing preview' : 'Preview typing indicator'}</button><button onClick={() => simulateReadReceipt(activeConversation)}><CheckCheck size={14}/>Simulate read receipts</button>{archivedConversations.includes(activeConversation) ? <button onClick={() => unarchiveConversation(activeConversation)}><Archive size={14}/>Move to inbox</button> : <button onClick={() => archiveConversation(activeConversation)}><Archive size={14}/>Archive conversation</button>}<button onClick={() => reportConversation(activeConversation)}><Flag size={14}/>Report conversation</button><button className="danger-action" onClick={() => blockConversationPerson(activeConversation)}><Ban size={14}/>Block member</button><button className="danger-action" onClick={() => deleteConversation(activeConversation)}><X size={14}/>Delete conversation</button></div>}</div></div></div>
            <div className="chat-context"><ShieldCheck size={14} /> Messages are private in this local prototype. Cloud delivery and account-level privacy require backend integration.</div>
            <div className="chat-messages"><div className="chat-day-label">CONVERSATION</div>{activeMessages.map((message) => { const outgoing = message.sender === 'me'; return <div className={`message-bubble-row ${outgoing ? 'outgoing' : 'incoming'}`} key={message.id}>{!outgoing && <Avatar initials={active.initials} tone={active.tone} size="xs" />}<div className="message-bubble">{message.text && <div>{message.text}</div>}{message.attachment && <div className="chat-attachment-preview">{message.attachment.type.startsWith('image/') ? <img src={message.attachment.dataUrl} alt={message.attachment.name}/> : <a href={message.attachment.dataUrl} download={message.attachment.name}><Paperclip size={13}/>{message.attachment.name}</a>}<small>{(message.attachment.size / 1024).toFixed(0)} KB</small></div>}<span>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {outgoing ? message.status === 'read' ? 'Seen' : message.status === 'delivered' ? 'Delivered' : 'Sent' : 'Received'} {outgoing && <CheckCheck size={12} />}</span></div></div>; })}{showTypingPreview && <div className="typing-indicator"><span></span><span></span><span></span><em>{active.name} is typing… (preview)</em></div>}</div>
            {messageAttachmentDraft && <div className="message-attachment-draft"><Paperclip size={14}/><span>{messageAttachmentDraft.name}</span><button onClick={() => setMessageAttachmentDraft(null)} aria-label="Remove attachment"><X size={14}/></button></div>}
            <div className="chat-composer"><label className="icon-button chat-file-button" aria-label="Attach a file" title="Attach a file"><Paperclip size={18}/><input type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={(event) => handleMessageAttachment(event.target.files?.[0])}/></label><input value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Write a message..." /><div className="emoji-picker-wrap"><button className="icon-button" onClick={() => setEmojiPickerOpen((open) => !open)} aria-label="Open emoji picker"><Smile size={18} /></button>{emojiPickerOpen && <div className="emoji-picker">{['😊','👋','🤝','🎉','👍','💡','🚀','❤️'].map((emoji) => <button key={emoji} onClick={() => setMessageDraft((draft) => `${draft}${emoji}`)}>{emoji}</button>)}</div>}</div><button className="send-button" onClick={sendMessage} disabled={!messageDraft.trim() && !messageAttachmentDraft} aria-label="Send message"><Send size={17} /></button></div>
          </> : <div className="message-empty chat-no-selection"><MessageCircle size={28}/><strong>Select a conversation</strong><span>Choose a conversation or start a new one.</span><button className="button button-primary button-small" onClick={() => { setNewMessageSearch(''); setModal('new-message'); }}>New message</button></div>}
        </div>
      </div>
    );
  };

  const renderPromote = () => {
    const activeCampaigns = campaigns.filter((campaign) => campaign.status === 'Active').length;
    const pendingCampaigns = campaigns.filter((campaign) => campaign.status === 'Pending review').length;
    const totalBudget = campaigns.reduce((sum, campaign) => sum + Number(String(campaign.budget).replace(/[^0-9.]/g, '')), 0);
    const filteredCampaigns = campaigns.filter((campaign) => campaignStatusFilter === 'All' || campaign.status === campaignStatusFilter);
    const formatDate = (date?: string) => date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not scheduled';
    const statusTone = (status: string) => status === 'Active' || status === 'Approved' ? 'campaign-tone-success' : status === 'Rejected' ? 'campaign-tone-danger' : status === 'Paused' ? 'campaign-tone-muted' : status === 'Completed' ? 'campaign-tone-complete' : 'campaign-tone-review';
    const demoAnalyticsCampaigns = [
      { id: 'demo-ai-launch', name: 'Enterprise AI launch — UAE', objective: 'Awareness', status: 'Completed', spend: 164, impressions: 32400, reach: 17200, clicks: 1280, engagements: 2550, leads: 72, conversions: 48 },
      { id: 'demo-founder-briefing', name: 'Founder briefing — GCC', objective: 'Engagement', status: 'Completed', spend: 108.5, impressions: 21700, reach: 11600, clicks: 782, engagements: 1700, leads: 48, conversions: 31 },
      { id: 'demo-expert-consult', name: 'Expert consultation — India', objective: 'Leads', status: 'Active', spend: 70.2, impressions: 14140, reach: 8300, clicks: 452, engagements: 990, leads: 28, conversions: 19 },
    ];
    const demoPlacements = [
      { name: 'Professional feed', impressions: 34200, clicks: 1220, spend: 142.8, engagements: 2540, leads: 66 },
      { name: 'Industry feed', impressions: 20100, clicks: 810, spend: 106.4, engagements: 1620, leads: 49 },
      { name: 'Company discovery', impressions: 8400, clicks: 296, spend: 51.3, engagements: 640, leads: 21 },
      { name: 'Event communities', impressions: 5540, clicks: 188, spend: 42.2, engagements: 440, leads: 12 },
    ];
    const demoTrend = [
      { label: '1', impressions: 3100, clicks: 104, spend: 15.1, leads: 6 }, { label: '2', impressions: 3650, clicks: 132, spend: 17.8, leads: 7 },
      { label: '3', impressions: 3980, clicks: 140, spend: 18.4, leads: 8 }, { label: '4', impressions: 4210, clicks: 151, spend: 19.6, leads: 9 },
      { label: '5', impressions: 4460, clicks: 160, spend: 21.2, leads: 10 }, { label: '6', impressions: 4780, clicks: 176, spend: 22.8, leads: 11 },
      { label: '7', impressions: 4920, clicks: 180, spend: 23.5, leads: 12 }, { label: '8', impressions: 4650, clicks: 165, spend: 22.1, leads: 10 },
      { label: '9', impressions: 5180, clicks: 192, spend: 25.2, leads: 11 }, { label: '10', impressions: 5320, clicks: 198, spend: 26.4, leads: 12 },
      { label: '11', impressions: 5480, clicks: 204, spend: 27.2, leads: 13 }, { label: '12', impressions: 5840, clicks: 216, spend: 29.1, leads: 13 },
      { label: '13', impressions: 6120, clicks: 229, spend: 31.0, leads: 14 }, { label: '14', impressions: 6550, clicks: 267, spend: 33.3, leads: 12 },
    ];
    const demoScale = analyticsRange === '7 days' ? 0.27 : analyticsRange === '90 days' ? 2.55 : 1;
    const demoSelectedRows = analyticsCampaignFilter === 'all' ? demoAnalyticsCampaigns : demoAnalyticsCampaigns.filter((row) => row.id === analyticsCampaignFilter);
    const liveSelectedRows = campaigns.filter((campaign) => analyticsCampaignFilter === 'all' || campaign.id === analyticsCampaignFilter);
    const metricNumber = (value: string | number | undefined) => Number(String(value ?? 0).replace(/[^0-9.-]/g, '')) || 0;
    const liveTotals = liveSelectedRows.reduce((totals, row) => ({
      spend: totals.spend + metricNumber(row.spend), impressions: totals.impressions + (row.impressions || 0),
      reach: totals.reach + (row.reach || 0), clicks: totals.clicks + (row.clicks || 0),
      engagements: totals.engagements + (row.engagements || 0), leads: totals.leads + (row.leads || 0), conversions: totals.conversions + (row.conversions || 0),
    }), { spend: 0, impressions: 0, reach: 0, clicks: 0, engagements: 0, leads: 0, conversions: 0 });
    const demoTotals = demoSelectedRows.reduce((totals, row) => ({ ...totals, spend: totals.spend + row.spend, impressions: totals.impressions + row.impressions, reach: totals.reach + row.reach, clicks: totals.clicks + row.clicks, engagements: totals.engagements + row.engagements, leads: totals.leads + row.leads, conversions: totals.conversions + row.conversions }), { spend: 0, impressions: 0, reach: 0, clicks: 0, engagements: 0, leads: 0, conversions: 0 });
    const rawAnalyticsTotals = analyticsPreviewMode ? demoTotals : liveTotals;
    const analyticsTotals = { spend: rawAnalyticsTotals.spend * (analyticsPreviewMode ? demoScale : 1), impressions: Math.round(rawAnalyticsTotals.impressions * (analyticsPreviewMode ? demoScale : 1)), reach: Math.round((analyticsPreviewMode && analyticsCampaignFilter === 'all' ? 31280 : rawAnalyticsTotals.reach) * (analyticsPreviewMode ? demoScale : 1)), clicks: Math.round(rawAnalyticsTotals.clicks * (analyticsPreviewMode ? demoScale : 1)), engagements: Math.round(rawAnalyticsTotals.engagements * (analyticsPreviewMode ? demoScale : 1)), leads: Math.round(rawAnalyticsTotals.leads * (analyticsPreviewMode ? demoScale : 1)), conversions: Math.round(rawAnalyticsTotals.conversions * (analyticsPreviewMode ? demoScale : 1)) };
    const analyticsCtr = analyticsTotals.impressions ? analyticsTotals.clicks / analyticsTotals.impressions * 100 : 0;
    const analyticsCpc = analyticsTotals.clicks ? analyticsTotals.spend / analyticsTotals.clicks : 0;
    const analyticsCpm = analyticsTotals.impressions ? analyticsTotals.spend / analyticsTotals.impressions * 1000 : 0;
    const analyticsCpl = analyticsTotals.leads ? analyticsTotals.spend / analyticsTotals.leads : 0;
    const analyticsFrequency = analyticsTotals.reach ? analyticsTotals.impressions / analyticsTotals.reach : 0;
    const analyticsEngagementRate = analyticsTotals.impressions ? analyticsTotals.engagements / analyticsTotals.impressions * 100 : 0;
    const analyticsTrend = (analyticsPreviewMode ? (analyticsRange === '7 days' ? demoTrend.slice(-7) : demoTrend) : []).map((point, index) => ({ ...point, label: String(index + 1), value: point[analyticsMetric] * (analyticsPreviewMode ? (analyticsRange === '90 days' ? 2.55 : analyticsRange === '7 days' ? 0.47 : 1) : 1) }));
    const analyticsMax = Math.max(1, ...analyticsTrend.map((point) => point.value));
    const analyticsCurrency = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
    const analyticsNumber = (value: number) => Math.round(value).toLocaleString('en-US');
    const analyticsPlacementRows = analyticsPreviewMode ? demoPlacements.map((row) => ({ ...row, impressions: Math.round(row.impressions * demoScale), clicks: Math.round(row.clicks * demoScale), spend: row.spend * demoScale, engagements: Math.round(row.engagements * demoScale), leads: Math.round(row.leads * demoScale) })) : [];
    const exportAnalytics = () => {
      const headers = ['Campaign','Objective','Status','Spend USD','Impressions','Reach','Clicks','CTR %','CPC USD','CPM USD','Engagements','Engagement rate %','Leads','Cost per lead USD','Conversions'];
      const rows = (analyticsPreviewMode ? demoSelectedRows : liveSelectedRows).map((row) => {
        const scale = analyticsPreviewMode ? demoScale : 1; const spend = metricNumber(row.spend) * scale; const impressions = Math.round((row.impressions || 0) * scale); const clicks = Math.round((row.clicks || 0) * scale); const reach = Math.round((row.reach || 0) * scale); const engagements = Math.round((row.engagements || 0) * scale); const leads = Math.round((row.leads || 0) * scale); const conversions = Math.round((row.conversions || 0) * scale);
        return [row.name, row.objective, row.status, spend.toFixed(2), impressions, reach, clicks, impressions ? (clicks / impressions * 100).toFixed(2) : '0.00', clicks ? (spend / clicks).toFixed(2) : '0.00', impressions ? (spend / impressions * 1000).toFixed(2) : '0.00', engagements, impressions ? (engagements / impressions * 100).toFixed(2) : '0.00', leads, leads ? (spend / leads).toFixed(2) : '0.00', conversions];
      });
      const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'advertising-analytics.csv'; anchor.click(); URL.revokeObjectURL(url); showToast('Advertising analytics exported.');
    };
    return <>
      <SectionTitle eyebrow="ADVERTISING MARKETPLACE" title="Promote your content" description="Create campaigns for relevant professional audiences across the network and authorised event placements." action={<button className="button button-primary" onClick={() => openCampaignWizard()}><Plus size={16}/> Create campaign</button>} />
      <div className="promote-hero"><div className="promote-hero-icon"><Megaphone size={25}/></div><div><span className="eyebrow light-eyebrow">SELF-SERVICE PROMOTION</span><h2>Reach the people who matter.</h2><p>Choose your content, select a professional audience, set your budget and submit a campaign for review.</p><button className="button welcome-button" onClick={() => openCampaignWizard()}>Create your first campaign <ArrowRight size={15}/></button></div><div className="promote-orbit"/></div>
      <div className="campaign-stats campaign-stats-four">
        <div className="campaign-stat"><span>Total planned budget</span><strong>{totalBudget.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</strong><small>Across {campaigns.length} saved campaigns</small></div>
        <div className="campaign-stat"><span>Campaigns in review</span><strong>{pendingCampaigns}</strong><small>Waiting for admin decision</small></div>
        <div className="campaign-stat"><span>Approved / active</span><strong>{campaigns.filter((campaign) => ['Approved','Active'].includes(campaign.status)).length}</strong><small>{activeCampaigns} currently active in demo</small></div>
        <div className="campaign-stat"><span>Delivered impressions</span><strong>—</strong><small>Live delivery not connected</small></div>
      </div>
      <div className="campaign-dashboard-tabs" role="tablist" aria-label="Advertising sections">
        {([['overview','Overview'],['analytics','Analytics'],['campaigns','Campaigns'],['billing','Billing'],['audience','Audience guide']] as Array<[CampaignDashboardTab,string]>).map(([key,label]) => <button key={key} role="tab" aria-selected={campaignDashboardTab === key} className={campaignDashboardTab === key ? 'active' : ''} onClick={() => setCampaignDashboardTab(key)}>{label}</button>)}
      </div>
      {campaignDashboardTab === 'overview' && <div className="campaign-overview-grid">
        <section className="campaign-panel campaign-overview-main"><div className="campaign-panel-heading"><div><h2>Campaign activity</h2><p>Your recent promotion activity and review status.</p></div><div className="campaign-heading-actions"><button className="text-button" onClick={() => setCampaignDashboardTab('analytics')}>View analytics <BarChart3 size={14}/></button><button className="text-button" onClick={() => setCampaignDashboardTab('campaigns')}>View all <ArrowRight size={14}/></button></div></div>
          {campaigns.length ? <div className="campaign-recent-list">{campaigns.slice(0,4).map((campaign) => <article className="campaign-recent-row" key={campaign.id}><div className="campaign-recent-icon"><Megaphone size={17}/></div><div className="campaign-recent-copy"><strong>{campaign.name}</strong><span>{campaign.objective} · {campaign.audience || 'Audience not set'} · {campaign.location || 'Location not set'}</span></div><span className={`campaign-status-pill ${statusTone(campaign.status)}`}>{campaign.status}</span><button className="icon-button subtle" aria-label={`View ${campaign.name}`} onClick={() => { setExpandedCampaignId(campaign.id); setCampaignDashboardTab('campaigns'); }}><ChevronRight size={17}/></button></article>)}</div> : <div className="campaign-empty"><Megaphone size={25}/><strong>No campaigns yet</strong><span>Create your first campaign to promote a public post.</span><button className="button button-primary button-small" onClick={() => openCampaignWizard()}>Create campaign</button></div>}
        </section>
        <aside className="campaign-panel campaign-quick-panel"><div className="campaign-panel-heading"><div><h2>Quick start</h2><p>How promotion works</p></div><Sparkles size={19}/></div>
          <div className="campaign-quick-step"><span>01</span><div><strong>Choose content</strong><small>Select a public post from your profile or company.</small></div></div>
          <div className="campaign-quick-step"><span>02</span><div><strong>Define the audience</strong><small>Choose markets, industries, roles and placements.</small></div></div>
          <div className="campaign-quick-step"><span>03</span><div><strong>Set budget & schedule</strong><small>Control the total planned spend and duration.</small></div></div>
          <div className="campaign-quick-step"><span>04</span><div><strong>Submit for review</strong><small>Campaigns require approval before delivery.</small></div></div>
          <button className="button button-outline full-button" onClick={() => setCampaignDashboardTab('audience')}>Explore audience options <ArrowRight size={14}/></button>
        </aside>
      </div>}
      {campaignDashboardTab === 'analytics' && <section className="ad-analytics-page">
        <div className="ad-analytics-toolbar">
          <div><div className="eyebrow">CAMPAIGN PERFORMANCE</div><h2>Advertising analytics</h2><p>Understand delivery, audience response and campaign outcomes.</p></div>
          <div className="ad-analytics-controls">
            <select aria-label="Analytics date range" value={analyticsRange} onChange={(event) => setAnalyticsRange(event.target.value as AnalyticsRange)}><option>7 days</option><option>30 days</option><option>90 days</option></select>
            <select aria-label="Filter analytics by campaign" value={analyticsCampaignFilter} onChange={(event) => setAnalyticsCampaignFilter(event.target.value)}>
              <option value="all">All campaigns</option>
              {analyticsPreviewMode ? demoAnalyticsCampaigns.map((row) => <option key={row.id} value={row.id}>{row.name}</option>) : campaigns.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
            <button className="button button-outline button-small" onClick={exportAnalytics}><Download size={14}/> Export report</button>
          </div>
        </div>
        <div className={`ad-analytics-source ${analyticsPreviewMode ? 'sample' : 'live'}`}>
          <div><ShieldCheck size={16}/><span><strong>{analyticsPreviewMode ? 'Illustrative sample data' : 'Local campaign records'}</strong>{analyticsPreviewMode ? 'These figures demonstrate the analytics experience. They are not real delivery, spend or audience results.' : 'Live ad delivery is not connected. Figures below are calculated only from locally recorded campaign fields.'}</span></div>
          <label className="ad-analytics-preview-toggle"><input type="checkbox" checked={analyticsPreviewMode} onChange={(event) => { setAnalyticsPreviewMode(event.target.checked); setAnalyticsCampaignFilter('all'); }}/> Preview sample data</label>
        </div>
        <div className="ad-analytics-kpis">
          <article className="ad-analytics-kpi"><span>Spend</span><strong>{analyticsCurrency(analyticsTotals.spend)}</strong><small>Campaign cost</small></article>
          <article className="ad-analytics-kpi"><span>Impressions</span><strong>{analyticsNumber(analyticsTotals.impressions)}</strong><small>Total ad displays</small></article>
          <article className="ad-analytics-kpi"><span>Reach</span><strong>{analyticsNumber(analyticsTotals.reach)}</strong><small>Estimated unique members reached</small></article>
          <article className="ad-analytics-kpi"><span>Clicks</span><strong>{analyticsNumber(analyticsTotals.clicks)}</strong><small>Destination clicks</small></article>
          <article className="ad-analytics-kpi"><span>Click-through rate</span><strong>{analyticsCtr.toFixed(2)}%</strong><small>Clicks ÷ impressions</small></article>
          <article className="ad-analytics-kpi"><span>Average CPC</span><strong>{analyticsCurrency(analyticsCpc)}</strong><small>Spend ÷ clicks</small></article>
          <article className="ad-analytics-kpi"><span>Leads</span><strong>{analyticsNumber(analyticsTotals.leads)}</strong><small>Recorded lead actions</small></article>
          <article className="ad-analytics-kpi"><span>Cost per lead</span><strong>{analyticsCurrency(analyticsCpl)}</strong><small>Spend ÷ leads</small></article>
        </div>
        <div className="ad-analytics-secondary-metrics">
          <div><span>Engagements</span><strong>{analyticsNumber(analyticsTotals.engagements)}</strong><small>{analyticsEngagementRate.toFixed(2)}% engagement rate</small></div>
          <div><span>Conversions</span><strong>{analyticsNumber(analyticsTotals.conversions)}</strong><small>Recorded conversion actions</small></div>
          <div><span>Average CPM</span><strong>{analyticsCurrency(analyticsCpm)}</strong><small>Cost per 1,000 impressions</small></div>
          <div><span>Average frequency</span><strong>{analyticsFrequency.toFixed(2)}×</strong><small>Impressions per reached member</small></div>
        </div>
        <div className="ad-analytics-main-grid">
          <section className="campaign-panel ad-analytics-chart-panel">
            <div className="campaign-panel-heading"><div><h2>Performance over time</h2><p>{analyticsRange} · {analyticsPreviewMode ? 'illustrative daily trend' : 'recorded local metrics'}</p></div><TrendingUp size={19}/></div>
            <div className="ad-analytics-chart-tools">{([['impressions','Impressions'],['clicks','Clicks'],['spend','Spend'],['leads','Leads']] as Array<[AnalyticsMetric,string]>).map(([key,label]) => <button key={key} className={analyticsMetric === key ? 'active' : ''} onClick={() => setAnalyticsMetric(key)}>{label}</button>)}</div>
            {analyticsPreviewMode ? <div className="ad-analytics-bars" role="img" aria-label={`${analyticsMetric} trend chart for ${analyticsRange}`}>
              {analyticsTrend.map((point, index) => <div className="ad-analytics-bar-column" key={`${point.label}-${index}`} title={`${point.label}: ${analyticsMetric === 'spend' ? analyticsCurrency(point.value) : analyticsNumber(point.value)}`}><div className="ad-analytics-bar-track"><span className="ad-analytics-bar" style={{ height: `${Math.max(5, point.value / analyticsMax * 100)}%` }}/></div><small>{point.label}</small></div>)}
            </div> : <div className="ad-analytics-empty"><BarChart3 size={25}/><strong>No live delivery trend yet</strong><span>When ad serving is connected, daily impressions, clicks, spend and leads will appear here.</span></div>}
            <div className="ad-analytics-chart-foot"><span><i/> {analyticsMetric[0].toUpperCase() + analyticsMetric.slice(1)}</span><small>{analyticsPreviewMode ? 'Sample trend — not actual delivery' : 'No delivery data received'}</small></div>
          </section>
          <section className="campaign-panel ad-analytics-funnel-panel">
            <div className="campaign-panel-heading"><div><h2>Campaign funnel</h2><p>From ad exposure to a recorded outcome.</p></div><Target size={19}/></div>
            <div className="ad-funnel-list">
              <div className="ad-funnel-item"><div><span>Impressions</span><strong>{analyticsNumber(analyticsTotals.impressions)}</strong></div><div className="ad-funnel-track"><i style={{ width: analyticsTotals.impressions ? '100%' : '0%' }}/></div></div>
              <div className="ad-funnel-item"><div><span>Clicks</span><strong>{analyticsNumber(analyticsTotals.clicks)}</strong></div><div className="ad-funnel-track"><i style={{ width: `${analyticsTotals.impressions ? analyticsTotals.clicks / analyticsTotals.impressions * 100 : 0}%` }}/></div><small>{analyticsCtr.toFixed(2)}% of impressions</small></div>
              <div className="ad-funnel-item"><div><span>Leads</span><strong>{analyticsNumber(analyticsTotals.leads)}</strong></div><div className="ad-funnel-track"><i style={{ width: `${analyticsTotals.impressions ? analyticsTotals.leads / analyticsTotals.impressions * 100 : 0}%` }}/></div><small>{analyticsTotals.clicks ? (analyticsTotals.leads / analyticsTotals.clicks * 100).toFixed(2) : '0.00'}% of clicks</small></div>
              <div className="ad-funnel-item"><div><span>Conversions</span><strong>{analyticsNumber(analyticsTotals.conversions)}</strong></div><div className="ad-funnel-track"><i style={{ width: `${analyticsTotals.impressions ? analyticsTotals.conversions / analyticsTotals.impressions * 100 : 0}%` }}/></div><small>{analyticsTotals.clicks ? (analyticsTotals.conversions / analyticsTotals.clicks * 100).toFixed(2) : '0.00'}% of clicks</small></div>
            </div>
            <div className="ad-analytics-funnel-note">Lead and conversion counts require a defined event or tracking integration in production.</div>
          </section>
        </div>
        <div className="ad-analytics-breakdown-grid">
          <section className="campaign-panel ad-analytics-breakdown-panel">
            <div className="campaign-panel-heading"><div><h2>Placement performance</h2><p>Compare where promoted content appears.</p></div><Layers size={19}/></div>
            {analyticsPreviewMode ? <div className="campaign-table-wrap"><table><thead><tr><th>PLACEMENT</th><th>IMPRESSIONS</th><th>CLICKS</th><th>CTR</th><th>SPEND</th><th>LEADS</th></tr></thead><tbody>{analyticsPlacementRows.map((row) => <tr key={row.name}><td><strong>{row.name}</strong></td><td>{analyticsNumber(row.impressions)}</td><td>{analyticsNumber(row.clicks)}</td><td>{(row.impressions ? row.clicks / row.impressions * 100 : 0).toFixed(2)}%</td><td>{analyticsCurrency(row.spend)}</td><td>{analyticsNumber(row.leads)}</td></tr>)}</tbody></table></div> : <div className="ad-analytics-empty compact"><Layers size={22}/><span>Placement delivery data will appear after campaigns begin serving.</span></div>}
          </section>
          <section className="campaign-panel ad-analytics-audience-panel">
            <div className="campaign-panel-heading"><div><h2>Audience insights</h2><p>Illustrative distribution by selected targeting segment.</p></div><Users size={19}/></div>
            {analyticsPreviewMode ? <div className="ad-audience-insights">
              <div><strong>By location</strong>{[['United Arab Emirates',40],['India',34],['Saudi Arabia',18],['Other markets',8]].map(([label,value]) => <div className="ad-audience-row" key={label}><span>{label}</span><strong>{value}%</strong><i><b style={{ width: `${value}%` }}/></i></div>)}</div>
              <div><strong>By industry</strong>{[['Technology',46],['Financial services',22],['Business services',17],['Other industries',15]].map(([label,value]) => <div className="ad-audience-row" key={label}><span>{label}</span><strong>{value}%</strong><i><b style={{ width: `${value}%` }}/></i></div>)}</div>
            </div> : <div className="ad-analytics-empty compact"><Users size={22}/><span>Audience breakdowns will appear when eligible impression data is available.</span></div>}
            <div className="ad-analytics-disclaimer">Audience insights are aggregated examples. Production reporting must use consented, privacy-safe cohort data and must not reveal individual viewers.</div>
          </section>
        </div>
        <section className="campaign-panel ad-analytics-campaign-table">
          <div className="campaign-panel-heading"><div><h2>Campaign performance</h2><p>Compare campaign outcomes and identify where budget is working.</p></div><button className="button button-outline button-small" onClick={exportAnalytics}><Download size={14}/> Export CSV</button></div>
          <div className="campaign-table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>STATUS</th><th>SPEND</th><th>IMPRESSIONS</th><th>CLICKS</th><th>CTR</th><th>LEADS</th><th>COST / LEAD</th></tr></thead><tbody>
            {(analyticsPreviewMode ? demoSelectedRows : liveSelectedRows).length ? (analyticsPreviewMode ? demoSelectedRows : liveSelectedRows).map((row) => { const scale = analyticsPreviewMode ? demoScale : 1; const spend = metricNumber(row.spend) * scale; const impressions = Math.round((row.impressions || 0) * scale); const clicks = Math.round((row.clicks || 0) * scale); const leads = Math.round((row.leads || 0) * scale); return <tr key={row.id}><td><strong>{row.name}</strong><small>{row.objective}</small></td><td><span className={`campaign-status-pill ${statusTone(row.status)}`}>{row.status}</span></td><td>{analyticsCurrency(spend)}</td><td>{analyticsNumber(impressions)}</td><td>{analyticsNumber(clicks)}</td><td>{(impressions ? clicks / impressions * 100 : 0).toFixed(2)}%</td><td>{analyticsNumber(leads)}</td><td>{analyticsCurrency(leads ? spend / leads : 0)}</td></tr>; }) : <tr><td colSpan={8}>No recorded campaign delivery metrics yet.</td></tr>}
          </tbody></table></div>
          <div className="ad-analytics-table-footer"><span>{analyticsPreviewMode ? 'Illustrative campaign examples' : 'Local campaign records'}</span><button className="text-button" onClick={() => setCampaignDashboardTab('campaigns')}>Manage campaigns <ArrowRight size={14}/></button></div>
        </section>
        <div className="campaign-disclaimer"><ShieldCheck size={15}/> Important: The sample preview is not real ad delivery. Once the platform serves campaigns, analytics will be populated from verified impression, click, conversion and billing events. No live tracking is connected in this frontend prototype.</div>
      </section>}
      {campaignDashboardTab === 'campaigns' && <section className="campaign-panel campaign-list-panel">
        <div className="campaign-panel-heading campaign-list-heading"><div><h2>Your campaigns</h2><p>Manage drafts, review requests and active promotions.</p></div><div className="campaign-list-actions"><select aria-label="Filter campaigns" value={campaignStatusFilter} onChange={(event) => setCampaignStatusFilter(event.target.value)}><option>All</option><option>Draft</option><option>Pending review</option><option>Approved</option><option>Active</option><option>Paused</option><option>Completed</option><option>Rejected</option></select><button className="button button-outline button-small" onClick={exportCampaigns} disabled={!campaigns.length}><Download size={14}/> Export CSV</button></div></div>
        {filteredCampaigns.length ? <div className="campaign-list">{filteredCampaigns.map((campaign) => <article className={`campaign-list-card ${expandedCampaignId === campaign.id ? 'expanded' : ''}`} key={campaign.id}>
          <div className="campaign-list-card-main"><div className="campaign-list-mark"><Megaphone size={18}/></div><div className="campaign-list-info"><strong>{campaign.name}</strong><span>{campaign.objective} · {campaign.audience || 'Audience not set'} · {campaign.location || 'Location not set'}</span><small>Created {campaign.createdAt ? new Date(campaign.createdAt).toLocaleDateString() : 'in this prototype'}</small></div><span className={`campaign-status-pill ${statusTone(campaign.status)}`}>{campaign.status}</span><strong className="campaign-budget-value">{campaign.budget}</strong><button className="icon-button subtle" aria-label="Toggle campaign details" onClick={() => setExpandedCampaignId((current) => current === campaign.id ? null : campaign.id)}><ChevronDown size={17}/></button></div>
          {expandedCampaignId === campaign.id && <div className="campaign-expanded-details"><div className="campaign-expanded-grid"><div><span>Industry</span><strong>{campaign.industry || 'All industries'}</strong></div><div><span>Professional roles</span><strong>{campaign.role || 'All roles'}</strong></div><div><span>Language</span><strong>{campaign.language || 'Any language'}</strong></div><div><span>Schedule</span><strong>{formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}</strong></div><div><span>Placements</span><strong>{(campaign.placements || ['Professional feed']).join(', ')}</strong></div><div><span>Billing</span><strong>{campaign.paymentStatus || 'Not charged — prototype'}</strong></div></div>{campaign.contentPreview && <div className="campaign-content-snippet"><span>Promoted content</span><p>{campaign.contentPreview}</p></div>}{campaign.adminNote && <div className="campaign-admin-note"><strong>Review note:</strong> {campaign.adminNote}</div>}<div className="campaign-row-actions">{campaign.status === 'Draft' && <button className="button button-primary button-small" onClick={() => updateCampaignStatus(campaign.id,'Pending review')}>Submit for review</button>}{campaign.status === 'Approved' && <button className="button button-primary button-small" onClick={() => updateCampaignStatus(campaign.id,'Active')}>Activate campaign</button>}{campaign.status === 'Active' && <button className="button button-outline button-small" onClick={() => updateCampaignStatus(campaign.id,'Paused')}><Pause size={13}/> Pause</button>}{campaign.status === 'Paused' && <button className="button button-primary button-small" onClick={() => updateCampaignStatus(campaign.id,'Active')}><Play size={13}/> Resume</button>}{campaign.status === 'Rejected' && <button className="button button-outline button-small" onClick={() => { const originalPost = posts.find((post) => post.id === campaign.postId); if (!originalPost || !canPromotePost(originalPost)) { showToast('The original post is no longer eligible for promotion. Create a new public post instead.'); return; } setSelectedPost(originalPost); setCampaignNameDraft(campaign.name); setCampaignWizardStep(1); setModal('promote'); }}>Edit & resubmit</button>}</div></div>}
        </article>)}</div> : <div className="campaign-empty"><Megaphone size={25}/><strong>No campaigns in this filter</strong><span>Change the filter or create a new campaign.</span><button className="button button-primary button-small" onClick={() => openCampaignWizard()}>Create campaign</button></div>}
        <div className="campaign-disclaimer"><ShieldCheck size={15}/> Campaigns are stored locally in this prototype. No ads are served and no payment is processed.</div>
      </section>}
      {campaignDashboardTab === 'billing' && <section className="campaign-panel campaign-billing-panel"><div className="campaign-panel-heading"><div><h2>Billing & payment history</h2><p>Review planned campaign budgets and payment state.</p></div><CreditCard size={20}/></div><div className="campaign-billing-summary"><div><span>Planned campaign budgets</span><strong>{totalBudget.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</strong></div><div><span>Payments processed</span><strong>$0.00</strong></div><div><span>Outstanding charges</span><strong>$0.00</strong></div></div><div className="campaign-table-wrap"><table><thead><tr><th>CAMPAIGN</th><th>PLANNED BUDGET</th><th>PAYMENT STATUS</th><th>CREATED</th></tr></thead><tbody>{campaigns.length ? campaigns.map((campaign) => <tr key={campaign.id}><td><strong>{campaign.name}</strong></td><td>{campaign.budget}</td><td><span className="campaign-status-pill campaign-tone-muted">Not charged</span></td><td>{campaign.createdAt ? new Date(campaign.createdAt).toLocaleDateString() : '—'}</td></tr>) : <tr><td colSpan={4}>No billing records yet.</td></tr>}</tbody></table></div><div className="campaign-disclaimer"><ShieldCheck size={15}/> This prototype does not collect card details or process payments. A payment provider will be integrated only after backend and compliance work.</div></section>}
      {campaignDashboardTab === 'audience' && <section className="campaign-audience-guide"><div className="campaign-panel-heading"><div><h2>Audience & placements</h2><p>Understand the targeting options currently modelled in the prototype.</p></div><Target size={20}/></div><div className="campaign-audience-grid"><article><MapPin size={20}/><strong>Location</strong><p>Choose a country or supported global market. City-level targeting can be added when audience density and location permissions are available.</p></article><article><Building2 size={20}/><strong>Industry</strong><p>Reach professionals by broad industry categories such as technology, finance, marketing, healthcare and business services.</p></article><article><Users size={20}/><strong>Professional role</strong><p>Choose broad professional functions and seniority-oriented segments without exposing individual member identities.</p></article><article><Layers size={20}/><strong>Placements</strong><p>Choose permanent professional feeds and, when authorised, participating event communities or company discovery spaces.</p></article></div><div className="campaign-disclaimer"><ShieldCheck size={15}/> Targeting uses member-provided professional information and permissioned platform signals. Private messages, private notes and personal contact lists are not advertising targeting sources.</div><button className="button button-primary" onClick={() => openCampaignWizard()}>Create a targeted campaign <ArrowRight size={15}/></button></section>}
    </>;
  };

  const renderContent = () => {
    const myContent = posts.filter((post) => post.author === profile.name || companies.some((company) => company.name === post.author && company.ownerUserId === 'current-user'));
    const totalViews = myContent.reduce((sum, post) => sum + (post.views || 0), 0);
    const totalEngagement = myContent.reduce((sum, post) => sum + post.likes + post.comments + post.shares, 0);
    const contentTabs: Array<{ key: typeof contentTab; label: string; icon: typeof Newspaper }> = [
      { key: 'for-you', label: 'For you', icon: Sparkles },
      { key: 'following', label: 'Following', icon: Users },
      { key: 'articles', label: 'Articles', icon: BookOpen },
      { key: 'videos', label: 'Videos', icon: Video },
      { key: 'trending', label: 'Trending', icon: TrendingUp },
    ];
    const recommendedPeople = people.filter((person) => !followedAuthors.includes(person.name)).slice(0, 4);
    const recommendedCompanies = discoverableCompanies.filter((company) => !followedCompanies.includes(company.id)).slice(0, 3);
    return <>
      <SectionTitle eyebrow="KNOWLEDGE · IDEAS · INDUSTRY" title="Content hub" description="Discover professional insights, useful articles and people worth following." action={<div className="content-header-actions"><button className="button button-outline" onClick={() => { setPostType('Article'); setPostDraft(''); setPostTitle(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setPostAsCompanyId(null); setModal('compose'); }}><BookOpen size={15}/> Write article</button><button className="button button-primary" onClick={() => { setPostType('Post'); setPostDraft(''); setPostTitle(''); setPostAttachment(undefined); setPostLinkDraft(''); setShowPostLink(false); setPostAudience('Public'); setPostAsCompanyId(null); setModal('compose'); }}><Plus size={15}/> Create post</button></div>} />
      <div className="content-hero"><div className="content-hero-copy"><span className="eyebrow">YOUR PROFESSIONAL KNOWLEDGE NETWORK</span><h2>Good ideas travel further <em>when shared.</em></h2><p>Explore conversations across industries, learn from practitioners and publish what you know.</p><div className="content-hero-actions"><button className="button content-hero-button" onClick={() => { setPostType('Article'); setPostDraft(''); setPostTitle(''); setModal('compose'); }}>Publish an article <PenLine size={15}/></button><button className="content-hero-link" onClick={() => setContentTab('trending')}>Explore trending topics <ArrowRight size={14}/></button></div></div><div className="content-hero-orbit content-orbit-one"/><div className="content-hero-orbit content-orbit-two"/><div className="content-hero-spark">✦</div></div>
      <div className="content-insight-grid">
        <div className="content-insight-card"><span>My published content</span><strong>{myContent.length}</strong><small><Newspaper size={13}/> Posts and articles you've created</small></div>
        <div className="content-insight-card"><span>Views on my content</span><strong>{totalViews.toLocaleString()}</strong><small><Eye size={13}/> Local prototype view counter</small></div>
        <div className="content-insight-card"><span>Engagement</span><strong>{totalEngagement.toLocaleString()}</strong><small><Heart size={13}/> Reactions, comments and shares</small></div>
      </div>
      <div className="content-hub-layout">
        <section className="content-main-column">
          <div className="content-discovery-tools"><div className="content-search"><Search size={16}/><input value={contentSearch} onChange={(event) => setContentSearch(event.target.value)} placeholder="Search posts, articles, people or topics..."/></div><div className="content-tab-row">{contentTabs.map((tab) => { const Icon = tab.icon; return <button key={tab.key} className={contentTab === tab.key ? 'active' : ''} onClick={() => setContentTab(tab.key)}><Icon size={15}/>{tab.label}</button>; })}</div></div>
          <div className="content-topic-row"><div className="content-topic-heading"><Hash size={14}/><strong>Explore topics</strong></div>{contentTopics.map((topic) => <button key={topic} className={`content-topic-chip ${contentTopic === topic ? 'active' : ''}`} onClick={() => setContentTopic(topic)}>{topic}</button>)}</div>
          <div className="content-results-heading"><div><h2>{contentTab === 'for-you' ? 'Recommended for you' : contentTab === 'following' ? 'From people you follow' : contentTab === 'articles' ? 'Professional articles' : contentTab === 'videos' ? 'Video insights' : 'Trending conversations'}</h2><span>{contentPosts.length} items · Explore practical knowledge from your network</span></div><select className="sort-button" value={feedSort} onChange={(event) => setFeedSort(event.target.value as typeof feedSort)} aria-label="Sort content"><option value="relevant">Recommended</option><option value="newest">Newest</option><option value="popular">Most popular</option></select></div>
          {contentPosts.length ? <div className="content-post-list">{contentPosts.map((post) => <PostCard key={post.id} post={post} liked={likedPosts.includes(post.id)} saved={savedPosts.includes(post.id)} canPromote={canPromotePost(post)} commentCount={post.comments + (commentsByPost[post.id]?.length || 0)} onLike={() => toggleLike(post.id)} onSave={() => toggleSave(post.id)} onPromote={() => openPromote(post)} onComment={() => openComments(post)} onShare={() => void sharePost(post)} onReport={() => reportPost(post.id)}/>)}</div> : <div className="content-empty-state"><Newspaper size={30}/><strong>No content found</strong><span>{contentTab === 'following' ? 'Follow more professionals to build your Following feed.' : contentTab === 'articles' ? 'Long-form professional articles will appear here.' : contentTab === 'videos' ? 'Video posts from your network will appear here.' : 'Try another search or topic, or publish the first post.'}</span><button className="button button-primary button-small" onClick={() => { setContentSearch(''); setContentTopic('All topics'); setContentTab('for-you'); }}>Reset filters</button></div>}
        </section>
        <aside className="content-side-column">
          <section className="content-side-card"><div className="content-side-title"><div><h3>Popular topics</h3><span>Join the conversation</span></div><TrendingUp size={17}/></div>{contentTopics.filter((topic) => topic !== 'All topics').slice(0, 7).map((topic, index) => <button className="content-trend-item" key={topic} onClick={() => { setContentTopic(topic); setContentTab('trending'); }}><span className="trend-rank">0{index + 1}</span><span><strong>{topic}</strong><small>Explore related posts</small></span><ChevronRight size={14}/></button>)}{contentTopics.length <= 1 && <p className="content-side-empty">Topics appear as members use hashtags in their posts.</p>}</section>
          <section className="content-side-card"><div className="content-side-title"><div><h3>People to follow</h3><span>Professionals in your network</span></div><Users size={17}/></div>{recommendedPeople.map((person) => <div className="content-follow-row" key={person.id}><Avatar initials={person.initials} tone={person.tone} size="sm"/><div className="content-follow-copy"><strong>{person.name}</strong><small>{person.role}</small></div><button className="content-follow-button" onClick={() => { const result = networkApi.members.toggleFollow(person.id, followedAuthors, person.name, activeAccountId); setFollowedAuthors(result.followedNames); showToast(`You are now following ${person.name}.`); }} aria-label={`Follow ${person.name}`}><Plus size={15}/></button></div>)}{recommendedPeople.length === 0 && <p className="content-side-empty">You're following all suggested people in this demo.</p>}</section>
          <section className="content-side-card"><div className="content-side-title"><div><h3>Companies to follow</h3><span>Updates from organisations</span></div><Building2 size={17}/></div>{recommendedCompanies.map((company) => <div className="content-follow-row" key={company.id}><div className="content-company-avatar">{initialsFromName(company.name)}</div><div className="content-follow-copy"><strong>{company.name}</strong><small>{company.industry}</small></div><button className="content-follow-button" onClick={() => { void toggleFollowCompany(company.id); }} aria-label={`Follow ${company.name}`}><Plus size={15}/></button></div>)}<button className="content-view-all" onClick={() => navigate('companies')}>Explore company directory <ArrowRight size={13}/></button></section>
          <section className="content-side-card content-creator-note"><Sparkles size={18}/><strong>Share what you know.</strong><p>Practical experience, useful ideas and thoughtful perspectives help make this network valuable.</p><button className="button button-primary button-small" onClick={() => { setPostType('Article'); setPostDraft(''); setPostTitle(''); setModal('compose'); }}>Write your first article</button></section>
        </aside>
      </div>
      <div className="content-prototype-note"><ShieldCheck size={14}/> Content discovery, views and follows are stored locally in this browser prototype. Cross-account feed distribution and verified analytics require the shared backend.</div>
    </>;
  };

  const renderProfile = () => {
    const profileChecks = [profile.name, profile.role, profile.company, profile.location, profile.about, profile.industry, profile.website, profile.offers.length, profile.lookingFor.length, profile.skills.length, profile.languages.length];
    const profileScore = Math.round((profileChecks.filter(Boolean).length / profileChecks.length) * 100);
    const verificationLabel = verification.status === 'verified' ? 'Verified' : verification.status === 'auto_verified_demo' ? 'Auto-check passed · DEMO' : verification.status === 'awaiting_code' ? 'Confirm work email' : verification.status === 'pending_review' ? 'Pending review' : verification.status === 'needs_info' ? 'More information needed' : verification.status === 'rejected' ? 'Verification declined' : verification.status === 'suspended' ? 'Verification suspended' : 'Not verified';
    return <>
      <SectionTitle eyebrow="YOUR PROFESSIONAL IDENTITY" title="My profile" description="A clear profile helps the right people understand who you are, what you offer and why they should connect." action={<div className="profile-header-actions"><button className="button button-outline" onClick={shareProfileSummary}><Share2 size={15}/> Share profile</button><button className="button button-outline" onClick={downloadBusinessCard}><Download size={15}/> Business card</button><button className="button button-primary" onClick={() => { setProfileDraft(profile); setModal('profile'); }}><Pencil size={15}/> Edit profile</button></div>} />
      <div className="profile-cover" style={getProfileCoverStyle(profile)}><div className="profile-cover-pattern" />{(profile.coverUrl || profile.coverTheme) && <span className="profile-cover-label">{profile.coverUrl ? 'Cover photo' : (profileCoverPresets.find((item) => item.id === profile.coverTheme)?.name || 'Professional cover')}</span>}</div>
      <div className="profile-main-card"><Avatar initials={profile.initials} tone={profile.tone} size="xl" image={profile.avatarUrl}/><div className="profile-main-info"><h2>{profile.name} {(verification.status === 'verified' || verification.status === 'auto_verified_demo') && <span title={verification.status === 'auto_verified_demo' ? 'Demo-only automated check' : 'Admin verified'}><BadgeCheck size={18} className="verified-icon" aria-label={verification.status === 'auto_verified_demo' ? 'Demo-only automated check' : 'Admin verified'}/></span>}</h2><p>{profile.role || 'Add your professional headline'}</p><span><Building2 size={14}/> {profile.company || 'Organisation not added'} <span className="bullet-sep">·</span> <MapPin size={14}/> {profile.location || 'Location not added'}</span><div className="profile-meta-pills">{profile.industry && <span>{profile.industry}</span>}{profile.experience && <span>{profile.experience} experience</span>}</div>{profile.website && <a className="profile-website" href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`} target="_blank" rel="noreferrer">{profile.website} <ExternalLink size={12}/></a>}</div><div className="profile-completion"><strong>Profile strength</strong><div className="completion-track"><span style={{ width: `${profileScore}%` }}/></div><small>{profileScore}% complete</small><button className="text-button" onClick={() => { setProfileDraft(profile); setModal('profile'); }}>Improve profile</button></div></div>
      <div className="profile-verification-strip"><div className="profile-verification-copy"><span className={`verification-status-dot ${verification.status}`}/><div><strong>{verificationLabel}</strong><small>{verification.reviewNote || (verification.status === 'verified' ? 'Your request was approved by an administrator.' : verification.status === 'auto_verified_demo' ? 'Local demonstration only. This is not a live verified credential.' : verification.status === 'awaiting_code' ? `Request ${verification.reference || ''} is waiting for work-email confirmation.` : verification.status === 'pending_review' ? `Request ${verification.reference || ''} is in the admin review queue.` : 'Automated checks can reduce manual work while keeping verification trustworthy.')}</small></div></div><button className="button button-outline button-small" onClick={() => { setVerificationDraft({ ...defaultVerification, ...verification }); setVerificationCodeDraft(''); setModal('verification'); }}>{['pending_review','awaiting_code','needs_info'].includes(verification.status) ? 'View request' : ['verified','auto_verified_demo'].includes(verification.status) ? 'Verification details' : 'Request verification'} <ShieldCheck size={14}/></button></div>
      <div className={`global-profile-link-panel ${currentGlobalProfileId() ? 'is-linked' : ''}`}><div><strong>{currentGlobalProfileId() ? 'Global profile connected' : 'Make this profile searchable everywhere'}</strong><span>{currentGlobalProfileId() ? 'This is the same profile other NETWORK members can discover. Your privacy settings still apply.' : 'Connect this profile once. Your name, work and company details will appear in global search—no second profile page.'}</span></div><button className={`button ${currentGlobalProfileId() ? 'button-outline' : 'button-primary'} button-small`} disabled={globalAccountBusy} onClick={() => hasSharedNetworkSession() ? void syncCurrentProfileToGlobalNetwork() : openGlobalAccountLink()}>{globalAccountBusy ? 'Connecting…' : currentGlobalProfileId() ? 'Sync profile' : 'Make searchable'} <ArrowRight size={14}/></button></div>
      <div className="profile-columns profile-columns-v10"><div className="profile-panel profile-main-details"><div className="profile-section-heading"><h3>About</h3><button className="icon-button subtle" aria-label="Edit about" onClick={() => { setProfileDraft(profile); setModal('profile'); }}><Pencil size={14}/></button></div><p>{profile.about || 'Add a professional introduction to help people understand your experience and interests.'}</p><div className="profile-panel-divider"/><h3>What I offer</h3><div className="profile-skill-tags">{profile.offers.length ? profile.offers.map((item) => <span key={item}>{item}</span>) : <small>Add your services, expertise or capabilities.</small>}</div><div className="profile-panel-divider"/><h3>What I am looking for</h3><div className="profile-skill-tags">{profile.lookingFor.length ? profile.lookingFor.map((item) => <span key={item}>{item}</span>) : <small>Add the people, opportunities or partnerships you want to find.</small>}</div><div className="profile-panel-divider"/><div className="profile-section-heading"><h3>Skills and expertise</h3><button className="text-button" onClick={() => { setProfileDraft(profile); setModal('profile'); }}>Edit</button></div><div className="profile-skill-tags">{profile.skills.length ? profile.skills.map((item) => <span key={item}>{item}</span>) : <small>Add your skills and specialist areas.</small>}</div></div>
        <div className="profile-side-column"><div className="profile-panel"><h3>Professional details</h3><div className="profile-detail-line"><BriefcaseBusiness size={15}/><div><small>Industry</small><strong>{profile.industry || 'Not added'}</strong></div></div><div className="profile-detail-line"><GraduationCap size={15}/><div><small>Experience</small><strong>{profile.experience || 'Not added'}</strong></div></div><div className="profile-detail-line"><Languages size={15}/><div><small>Languages</small><strong>{profile.languages.length ? profile.languages.join(', ') : 'Not added'}</strong></div></div>{profile.socialLinks.length > 0 && <><div className="profile-panel-divider"/><h3>Social and professional links</h3><div className="profile-links-list">{profile.socialLinks.map((link) => <a key={link} href={link.startsWith('http') ? link : `https://${link}`} target="_blank" rel="noreferrer"><Link2 size={13}/>{link}<ExternalLink size={11}/></a>)}</div></>}</div>
        <div className="profile-panel profile-network-panel"><h3>Network overview</h3><div className="profile-number-row"><div><strong>{acceptedConnections.length}</strong><span>Connections</span></div><div><strong>{posts.filter((post) => post.author === profile.name).length}</strong><span>Posts</span></div><div><strong>{joinedEvents.length}</strong><span>Events</span></div></div><div className="profile-panel-divider"/><h3>Profile visibility</h3><div className="profile-visibility-summary"><ShieldCheck size={15}/><span>{settings.profileVisibility === 'Public' ? 'Your profile is set to Public' : 'Your profile is limited to connections'}</span></div><button className="button button-outline settings-shortcut" onClick={() => { setSettingsSection('privacy'); navigate('settings'); }}><Settings size={15}/> Privacy settings <ArrowRight size={14}/></button></div></div></div>
    </>;
  };

  const renderCompanies = () => {
    const visibleCompanies = sharedCompanyMode ? companies.filter((company) => sharedCompanyIds.includes(company.id)) : companies;
    const selectedCompany = visibleCompanies.find((company) => company.id === selectedCompanyId);
    if (selectedCompany) {
      const owned = isCompanyOwner(selectedCompany);
      const companyPosts = posts.filter((post) => post.company === selectedCompany.name || post.author === selectedCompany.name);
      const verificationLabel: Record<CompanyVerificationStatus, string> = { not_requested: 'Not verified', pending_review: 'Verification pending', verified: 'Verified organisation', needs_info: 'More information required', rejected: 'Verification declined', suspended: 'Verification suspended' };
      return <>
        <SectionTitle eyebrow="ORGANISATION PROFILE" title={selectedCompany.name} description="Explore this organisation, its people, work and professional updates." action={<button className="button button-outline" onClick={() => { setSelectedCompanyId(null); setCompanySection('overview'); }}><ChevronRight size={15} className="back-chevron"/> All organisations</button>} />
        {sharedCompanyMode && <div className="b2b-data-mode is-shared"><span className="b2b-data-mode-indicator"/><div><strong>Shared company profile</strong><small>Changes, team and follower records are saved on the shared API.</small></div><button className="button button-outline button-small" onClick={() => refreshSharedCompanyData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Refresh</button></div>}
        <div className="company-cover" style={selectedCompany.coverUrl ? { backgroundImage: `linear-gradient(90deg,rgba(8,18,30,.45),rgba(8,18,30,.08)),url("${selectedCompany.coverUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}><div className="company-cover-orbit"/><span className="company-cover-label">{selectedCompany.industry}</span></div>
        <div className="company-profile-heading"><div className="company-logo-large">{selectedCompany.logoUrl ? <img src={selectedCompany.logoUrl} alt={`${selectedCompany.name} logo`}/> : initialsFromName(selectedCompany.name)}</div><div className="company-heading-copy"><div className="company-name-line"><h2>{selectedCompany.name}</h2>{selectedCompany.verificationStatus === 'verified' && <span className="company-verified-pill"><BadgeCheck size={14}/> Verified organisation</span>}</div><p>{selectedCompany.tagline || selectedCompany.industry}</p><div className="company-quick-meta"><span><Building2 size={13}/>{selectedCompany.industry}</span><span><MapPin size={13}/>{selectedCompany.headquarters}</span><span><Users size={13}/>{selectedCompany.size}</span></div></div><div className="company-profile-actions"><button className={`button ${followedCompanies.includes(selectedCompany.id) ? 'button-secondary' : 'button-primary'}`} onClick={() => toggleFollowCompany(selectedCompany.id)}>{followedCompanies.includes(selectedCompany.id) ? <><Check size={15}/> Following</> : <><Plus size={15}/> Follow</>}</button>{owned && <button className="button button-outline" onClick={() => openCompanyEdit(selectedCompany)}><Pencil size={14}/> Edit page</button>}</div></div>
        <div className="company-stat-row"><div><strong>{selectedCompany.followers.toLocaleString()}</strong><span>Followers</span></div><div><strong>{selectedCompany.team.length}</strong><span>Team members</span></div><div><strong>{companyPosts.length}</strong><span>Updates</span></div><div><strong>{selectedCompany.founded || '—'}</strong><span>Founded</span></div></div>
        <div className="company-section-tabs">{([{key:'overview',label:'Overview'},{key:'team',label:'People'},{key:'updates',label:'Updates'}] as const).map((tab) => <button key={tab.key} className={companySection === tab.key ? 'active' : ''} onClick={() => setCompanySection(tab.key)}>{tab.label}</button>)}</div>
        {companySection === 'overview' && <div className="company-detail-grid"><section className="company-detail-panel"><div className="company-section-heading"><h3>About the organisation</h3>{owned && <button className="text-button" onClick={() => openCompanyEdit(selectedCompany)}>Edit</button>}</div><p>{selectedCompany.about || 'This organisation has not added an introduction yet.'}</p><div className="company-panel-divider"/><h3>What we do</h3><div className="company-service-tags">{selectedCompany.services.length ? selectedCompany.services.map((service) => <span key={service}>{service}</span>) : <small>No services added yet.</small>}</div></section><aside className="company-detail-panel"><h3>Organisation information</h3><div className="company-info-line"><Building2 size={15}/><span><small>Organisation type</small><strong>{selectedCompany.companyType}</strong></span></div><div className="company-info-line"><Users size={15}/><span><small>Company size</small><strong>{selectedCompany.size}</strong></span></div><div className="company-info-line"><MapPin size={15}/><span><small>Headquarters</small><strong>{selectedCompany.headquarters}</strong></span></div>{selectedCompany.website && <a className="company-website-link" href={selectedCompany.website} target="_blank" rel="noreferrer"><Globe2 size={14}/>{selectedCompany.website}<ExternalLink size={12}/></a>}{selectedCompany.contactEmail && <div className="company-info-line"><MailCheck size={15}/><span><small>Contact email</small><strong>{selectedCompany.contactEmail}</strong></span></div>}</aside></div>}
        {companySection === 'team' && <section className="company-detail-panel company-team-panel"><div className="company-section-heading"><div><h3>People at {selectedCompany.name}</h3><p>Members associated with this organisation.</p></div>{owned && <button className="button button-primary button-small" onClick={() => { setCompanyTeamDraft({ name: '', title: '', email: '', role: 'Member' }); setModal('company-team'); }}><UserPlus size={14}/> Add team member</button>}</div><div className="company-team-grid">{selectedCompany.team.map((member) => <article className="company-team-card" key={member.id}><Avatar initials={member.initials} tone={member.tone} size="lg"/><div><strong>{member.name}</strong><span>{member.title}</span><small>{member.role}{member.status === 'invited' ? ' · Invitation pending' : ''}</small></div>{owned && member.role !== 'Owner' && <button className="icon-button subtle" title="Remove team member" onClick={() => removeCompanyTeamMember(selectedCompany.id, member.id)}><XCircle size={16}/></button>}</article>)}</div>{!selectedCompany.team.length && <div className="company-empty-state"><Users size={24}/><strong>No team members listed</strong><span>The organisation can add its team here.</span></div>}</section>}
        {companySection === 'updates' && <section className="company-updates-panel"><div className="company-section-heading"><div><h3>Updates from {selectedCompany.name}</h3><p>News, announcements and insights published by this organisation.</p></div>{owned && <button className="button button-primary button-small" onClick={() => startCompanyUpdate(selectedCompany)}><Plus size={14}/> Create update</button>}</div>{companyPosts.length ? companyPosts.map((post) => <PostCard key={post.id} post={post} liked={likedPosts.includes(post.id)} saved={savedPosts.includes(post.id)} canPromote={canPromotePost(post)} commentCount={post.comments + (commentsByPost[post.id]?.length || 0)} onLike={() => toggleLike(post.id)} onSave={() => toggleSave(post.id)} onPromote={() => openPromote(post)} onComment={() => openComments(post)} onShare={() => void sharePost(post)} onReport={() => reportPost(post.id)}/>) : <div className="company-empty-state"><Megaphone size={24}/><strong>No company updates yet</strong><span>{owned ? 'Publish the first organisation update.' : 'This organisation has not published an update yet.'}</span></div>}</section>}
        <div className="company-verification-footer"><div><strong>{verificationLabel[selectedCompany.verificationStatus]}</strong><small>{selectedCompany.verificationNote || (selectedCompany.verificationStatus === 'verified' ? 'This organisation was approved in the local admin demo.' : 'Organisation verification is separate from personal profile verification.')}</small></div>{owned && selectedCompany.verificationStatus !== 'verified' && <button className="button button-outline button-small" onClick={() => { setCompanyVerificationDraft({ email: selectedCompany.contactEmail, note: '' }); setModal('company-verification'); }}><ShieldCheck size={14}/> Request organisation verification</button>}</div>
      </>;
    }
    const query = companySearch.trim().toLowerCase();
    const list = visibleCompanies.filter((company) => {
      const matchesQuery = !query || `${company.name} ${company.tagline} ${company.industry} ${company.headquarters} ${company.about}`.toLowerCase().includes(query);
      const matchesIndustry = companyIndustryFilter === 'All industries' || company.industry === companyIndustryFilter;
      return matchesQuery && matchesIndustry;
    });
    const industryOptions = ['All industries', ...Array.from(new Set(visibleCompanies.map((company) => company.industry))).sort()];
    return <>
      <SectionTitle eyebrow="ORGANISATIONS & COMPANIES" title="Company network" description="Discover organisations, follow the businesses you care about and explore the people behind them." action={<button className="button button-primary" onClick={openCompanyCreate}><Plus size={16}/> Create organisation</button>} />
      {sharedCompanyMode ? <div className="b2b-data-mode is-shared"><span className="b2b-data-mode-indicator"/><div><strong>Shared company directory</strong><small>Company pages, team records, follow counts and verification requests sync through the shared API.</small></div><button className="button button-outline button-small" onClick={() => refreshSharedCompanyData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Refresh</button></div> : sharedCompanyError ? <div className="b2b-data-mode is-warning"><span>{sharedCompanyError}</span><button className="button button-outline button-small" onClick={() => refreshSharedCompanyData().catch((error) => showToast(error instanceof Error ? error.message : 'Refresh failed.'))}>Retry</button></div> : null}
      <div className="company-directory-hero"><div><span className="eyebrow light-eyebrow">BUSINESSES · TEAMS · COMMUNITIES</span><h2>Every organisation has a place in the network.</h2><p>Discover companies, meet their people and follow what they are building.</p></div><div className="company-directory-orb"/></div>
      <div className="company-directory-stats"><div><strong>{visibleCompanies.length}</strong><span>Organisations</span></div><div><strong>{visibleCompanies.filter((company) => company.verificationStatus === 'verified').length}</strong><span>Verified organisations</span></div><div><strong>{visibleCompanies.filter((company) => followedCompanies.includes(company.id)).length}</strong><span>Following</span></div></div>
      <div className="company-directory-toolbar"><label className="company-search"><Search size={16}/><input value={companySearch} onChange={(event) => setCompanySearch(event.target.value)} placeholder="Search organisations, industries or locations"/></label><select value={companyIndustryFilter} onChange={(event) => setCompanyIndustryFilter(event.target.value)} aria-label="Filter organisations by industry">{industryOptions.map((industry) => <option key={industry}>{industry}</option>)}</select></div>
      {list.length ? <div className="company-directory-grid">{list.map((company) => <article className="company-directory-card" key={company.id}><button className="company-directory-cover" onClick={() => openCompany(company.id)} style={company.coverUrl ? { backgroundImage: `linear-gradient(115deg,rgba(7,15,28,.78),rgba(7,15,28,.22)),url("${company.coverUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}><span>{company.industry}</span></button><div className="company-directory-card-body"><div className="company-directory-card-head"><div className="company-logo-small">{company.logoUrl ? <img src={company.logoUrl} alt=""/> : initialsFromName(company.name)}</div><button className={`company-follow-icon ${followedCompanies.includes(company.id) ? 'following' : ''}`} onClick={() => toggleFollowCompany(company.id)} aria-label={followedCompanies.includes(company.id) ? 'Unfollow organisation' : 'Follow organisation'}>{followedCompanies.includes(company.id) ? <Check size={16}/> : <Plus size={16}/>}</button></div><button className="company-directory-name" onClick={() => openCompany(company.id)}>{company.name} {company.verificationStatus === 'verified' && <BadgeCheck size={14}/>}</button><div className="company-directory-meta">{company.companyType} · {company.size}</div><p>{company.tagline}</p><div className="company-directory-foot"><span><MapPin size={12}/>{company.headquarters}</span><span><Users size={12}/>{company.followers.toLocaleString()} followers</span></div><button className="button button-outline company-view-button" onClick={() => openCompany(company.id)}>View organisation <ArrowRight size={14}/></button></div></article>)}</div> : <div className="company-empty-state"><Building2 size={28}/><strong>No organisations found</strong><span>Try a different search or create an organisation page.</span><button className="button button-primary button-small" onClick={openCompanyCreate}>Create organisation</button></div>}
    </>;
  };

  const renderSaved = () => {
    const saved = posts.filter((post) => savedPosts.includes(post.id) && canViewPost(post));
    return <><SectionTitle eyebrow="YOUR PERSONAL LIBRARY" title="Saved items" description="Posts you've bookmarked for future reference." action={<span className="settings-count">{saved.length} saved</span>} />{saved.length ? <div className="saved-post-list">{saved.map((post) => <PostCard key={post.id} post={post} liked={likedPosts.includes(post.id)} saved canPromote={canPromotePost(post)} commentCount={post.comments + (commentsByPost[post.id]?.length || 0)} onLike={() => toggleLike(post.id)} onSave={() => toggleSave(post.id)} onPromote={() => openPromote(post)} onComment={() => openComments(post)} onShare={() => void sharePost(post)} onReport={() => reportPost(post.id)} />)}</div> : <div className="settings-empty"><Bookmark size={28}/><h3>No saved posts yet</h3><p>Use the bookmark icon on any post to keep it here.</p><button className="button button-primary" onClick={() => navigate('home')}>Explore network updates</button></div>}</>;
  };

  const renderActivity = () => (
    <>
      <SectionTitle eyebrow="YOUR NETWORK, IN ONE PLACE" title="Activity & notifications" description="Connection requests, messages, event updates, company activity and campaign reviews—all together." action={<div className="activity-head-actions"><button className="button button-outline button-small" onClick={markAllActivityRead}><CheckCheck size={14}/> Mark all read</button><button className="button button-outline button-small" onClick={clearReadActivity} disabled={!activityItems.some((item) => item.read)}><Trash2 size={14}/> Clear read</button></div>} />
      <div className="activity-summary-grid">
        <button className="activity-summary-card" onClick={() => setActivityFilter('All')}><span>Total activity</span><strong>{activityCounts.All}</strong><small>All recent updates</small></button>
        <button className="activity-summary-card activity-summary-unread" onClick={() => setActivityFilter('Unread')}><span>Unread</span><strong>{activityCounts.Unread}</strong><small>Needs your attention</small></button>
        <button className="activity-summary-card" onClick={() => setActivityFilter('Connections')}><span>Connection updates</span><strong>{activityCounts.Connections}</strong><small>Requests and acceptances</small></button>
        <button className="activity-summary-card" onClick={() => setActivityFilter('Events')}><span>Event updates</span><strong>{activityCounts.Events}</strong><small>RSVPs and reminders</small></button>
      </div>
      <div className="activity-toolbar">
        <label className="activity-search"><Search size={16}/><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Search activity..."/><kbd>⌘ F</kbd></label>
        <div className="activity-filter-row" role="group" aria-label="Filter activity">
          {(['All','Unread','Connections','Messages','Events','Companies','Content','Advertising','Account'] as ActivityFilter[]).map((filter) => <button key={filter} className={`activity-filter-chip ${activityFilter === filter ? 'active' : ''}`} onClick={() => setActivityFilter(filter)}>{filter}{filter === 'Unread' && activityCounts.Unread > 0 ? <span>{activityCounts.Unread}</span> : null}</button>)}
        </div>
      </div>
      <div className="activity-list-head"><div><h2>{activityFilter === 'All' ? 'Recent activity' : activityFilter === 'Unread' ? 'Unread activity' : `${activityFilter} activity`}</h2><p>{filteredActivityItems.length} {filteredActivityItems.length === 1 ? 'update' : 'updates'}</p></div><span className="activity-storage-note"><ShieldCheck size={13}/> Saved on this device</span></div>
      {filteredActivityItems.length ? <div className="activity-feed">{filteredActivityItems.map((item) => <article key={item.id} className={`activity-card ${item.read ? 'activity-read' : 'activity-unread'}`}>
        <button className="activity-card-main" onClick={() => openActivityItem(item)}><span className={`activity-category-icon category-${item.category.toLowerCase()}`}>{activityIcon(item.category)}</span><span className="activity-card-copy"><span className="activity-card-meta"><span className={`activity-category-label category-label-${item.category.toLowerCase()}`}>{item.category}</span><time>{formatActivityTime(item.createdAt)}</time>{item.source === 'sample' && <em>Sample</em>}</span><strong>{item.title}</strong><span>{item.description}</span></span>{!item.read && <i className="activity-unread-dot" aria-label="Unread"/>}<ChevronRight size={17} className="activity-open-chevron"/></button>
        <div className="activity-card-actions"><button onClick={() => markActivityRead(item.id, !item.read)}>{item.read ? <><MailCheck size={13}/> Mark unread</> : <><Check size={13}/> Mark read</>}</button><button onClick={() => setActivityItems(networkApi.resources.activity.remove(item.id, activityItems, activeAccountId).data)}><X size={13}/> Remove</button></div>
      </article>)}</div> : <div className="activity-empty"><Bell size={30}/><strong>You're all caught up</strong><span>{activitySearch || activityFilter !== 'All' ? 'No activity matches these filters. Try another category or search.' : 'Updates from your network will appear here.'}</span><button className="button button-outline button-small" onClick={() => { setActivityFilter('All'); setActivitySearch(''); }}>Clear filters</button></div>}
      <div className="activity-footer-note"><ShieldCheck size={15}/><span>These are local prototype notifications. Live cross-user alerts, email delivery and push notifications will be connected when the shared backend is implemented.</span></div>
    </>
  );

  const renderCompanyAdmin = () => {
    const requests = companies.filter((company) => ['pending_review', 'needs_info'].includes(company.verificationStatus));
    const verified = companies.filter((company) => company.verificationStatus === 'verified').length;
    return <>
      <SectionTitle eyebrow="PLATFORM CONTROL CENTRE" title="Organisation verification" description="Review company pages separately from individual professional verification." action={<div className="admin-title-actions"><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('members')}><UserCheck size={14}/> Member verification</button><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('ads')}><Megaphone size={14}/> Ad review</button></div>} />
      <div className="admin-demo-warning"><AlertTriangle size={17}/><div><strong>Local administrator workspace</strong><span>These decisions only affect this browser prototype. Production approval must be restricted to server-authorised administrators and backed by evidence checks.</span></div></div>
      <div className="verification-admin-stats"><div className="verification-admin-stat"><span>Pending organisation reviews</span><strong>{requests.length}</strong><small>Company pages awaiting a decision</small></div><div className="verification-admin-stat"><span>Verified organisations</span><strong>{verified}</strong><small>Approved in this local demo</small></div><div className="verification-admin-stat"><span>Total organisations</span><strong>{companies.length}</strong><small>Directory entries</small></div><div className="verification-admin-stat"><span>Followed by you</span><strong>{followedCompanies.length}</strong><small>Your own follows</small></div></div>
      <div className="verification-admin-panel"><div className="verification-admin-toolbar"><div><h2>Organisation requests</h2><p>Domain matching is a pre-check only; approve only after reviewing evidence.</p></div></div>
        {requests.length ? <div className="verification-admin-list">{requests.map((company) => <article className="verification-admin-card" key={company.id}><div className="verification-admin-card-head"><div className="verification-request-person"><div className="company-logo-small">{initialsFromName(company.name)}</div><div><strong>{company.name}</strong><small>{company.industry} · {company.headquarters}</small></div></div><span className={`admin-status-badge status-${company.verificationStatus}`}>{company.verificationStatus === 'needs_info' ? 'Needs information' : 'Pending review'}</span></div><div className="verification-admin-fields"><div><span>Company email</span><strong>{company.verificationEmail || company.contactEmail || 'Not provided'}</strong></div><div><span>Website</span><strong>{company.website || 'Not provided'}</strong></div><div><span>Company type</span><strong>{company.companyType}</strong></div><div><span>Team members</span><strong>{company.team.length}</strong></div></div><p className="verification-admin-notes">{company.about}</p><div className="verification-admin-review-note"><strong>Pre-check note:</strong> {company.verificationNote || 'No additional note supplied.'}</div><div className="verification-admin-actions"><button className="button button-outline button-small" onClick={() => decideCompanyVerification(company.id,'needs_info','Please provide additional evidence of legal registration or control of the organisation website.')}>Request info</button><button className="button button-danger button-small" onClick={() => decideCompanyVerification(company.id,'rejected','Organisation evidence was insufficient.')}>Reject</button><button className="button button-primary button-small" onClick={() => decideCompanyVerification(company.id,'verified','Organisation evidence reviewed and approved by the administrator.')}>Approve organisation</button></div></article>)}</div> : <div className="verification-admin-empty"><Building2 size={28}/><strong>No organisation requests pending</strong><span>Company verification requests will appear here.</span></div>}
      </div>
      <p className="admin-demo-footnote">Never verify a company solely because its submitted email domain matches its website. Production checks should establish organisation existence, domain control and applicant authority through trustworthy evidence.</p>
    </>;
  };

  const renderAdAdmin = () => {
    const pending = campaigns.filter((campaign) => campaign.status === 'Pending review');
    const approved = campaigns.filter((campaign) => campaign.status === 'Approved' || campaign.status === 'Active').length;
    const rejected = campaigns.filter((campaign) => campaign.status === 'Rejected').length;
    const query = adminCampaignSearch.trim().toLowerCase();
    const visible = pending.filter((campaign) => `${campaign.name} ${campaign.contentAuthor || ''} ${campaign.audience || ''} ${campaign.location || ''}`.toLowerCase().includes(query));
    return <>
      <SectionTitle eyebrow="PLATFORM CONTROL CENTRE" title="Advertising review" description="Review campaign submissions before they become eligible for delivery." action={<div className="admin-title-actions"><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('members')}><ShieldCheck size={14}/> Member verification</button><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('companies')}><Building2 size={14}/> Company verification</button><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('ads')}><Megaphone size={14}/> Ad review</button><span className="admin-demo-pill"><ShieldCheck size={13}/> Local Super Admin demo</span></div>} />
      <div className="admin-demo-warning"><AlertTriangle size={17}/><div><strong>Local advertising review queue</strong><span>These decisions are stored in this browser only. Production ad approval, billing and delivery must be enforced by trusted server-side services. Approving here does not publish or charge for an advertisement.</span></div></div>
      <div className="verification-admin-stats"><div className="verification-admin-stat"><span>Pending campaigns</span><strong>{pending.length}</strong><small>Awaiting review</small></div><div className="verification-admin-stat"><span>Approved / active</span><strong>{approved}</strong><small>Approved in this prototype</small></div><div className="verification-admin-stat"><span>Rejected</span><strong>{rejected}</strong><small>Closed submissions</small></div><div className="verification-admin-stat"><span>Total submissions</span><strong>{campaigns.length}</strong><small>Local demo campaigns</small></div></div>
      <div className="verification-admin-panel"><div className="verification-admin-toolbar"><div><h2>Campaigns awaiting review</h2><p>Check the creative, audience, destination and placement selection.</p></div><div className="admin-search"><Search size={15}/><input value={adminCampaignSearch} onChange={(event) => setAdminCampaignSearch(event.target.value)} placeholder="Search campaign or advertiser"/></div></div>
        {visible.length ? <div className="verification-admin-list">{visible.map((campaign) => <article className="verification-admin-card" key={campaign.id}><div className="verification-admin-card-head"><div><div className="verification-request-person"><div className="campaign-list-mark"><Megaphone size={17}/></div><div><strong>{campaign.name}</strong><small>{campaign.contentAuthor || profile.name} · {campaign.createdAt ? new Date(campaign.createdAt).toLocaleString() : 'Local demo'}</small></div></div></div><span className="admin-status-badge status-pending_review">Pending review</span></div><div className="verification-admin-fields"><div><span>Objective</span><strong>{campaign.objective}</strong></div><div><span>Audience</span><strong>{campaign.audience || '—'}</strong></div><div><span>Location</span><strong>{campaign.location || '—'}</strong></div><div><span>Budget</span><strong>{campaign.budget}</strong></div><div><span>Industry / role</span><strong>{campaign.industry || 'All'} · {campaign.role || 'All roles'}</strong></div><div><span>Placements</span><strong>{(campaign.placements || []).join(', ') || '—'}</strong></div></div>{campaign.contentPreview && <p className="verification-admin-notes">{campaign.contentPreview}</p>}{campaign.destinationUrl && <div className="verification-admin-review-note"><strong>Destination:</strong> {campaign.destinationUrl}</div>}<div className="verification-admin-actions"><button className="button button-danger button-small" onClick={() => updateCampaignStatus(campaign.id,'Rejected','Rejected by administrator during local demo review.')}>Reject</button><button className="button button-primary button-small" onClick={() => updateCampaignStatus(campaign.id,'Approved','Approved by administrator in local demo. No delivery or payment is active.')}>Approve campaign</button></div></article>)}</div> : <div className="verification-admin-empty"><Megaphone size={28}/><strong>{pending.length ? 'No matching campaigns' : 'No campaigns awaiting review'}</strong><span>{pending.length ? 'Try a different search.' : 'New campaign submissions will appear here.'}</span></div>}
      </div>
      <p className="admin-demo-footnote">Review in this local UI is a workflow prototype only. Before production, implement server-side policy validation, advertiser identity checks, destination URL scanning, creative moderation, payment authorisation and audited reviewer permissions.</p>
    </>;
  };

  const renderAdmin = () => {
    if (adminWorkspaceTab === 'companies') return renderCompanyAdmin();
    if (adminWorkspaceTab === 'ads') return renderAdAdmin();
    const q = adminSearch.trim().toLowerCase();
    const filtered = verificationQueue.filter((item) => {
      const matchesSearch = !q || `${item.requesterName || ''} ${item.organisation} ${item.workEmail} ${item.reference || ''} ${item.category}`.toLowerCase().includes(q);
      const matchesStatus = adminStatusFilter === 'All'
        || (adminStatusFilter === 'Needs review' && ['pending_review','awaiting_code','needs_info'].includes(item.status))
        || (adminStatusFilter === 'Verified' && ['verified','auto_verified_demo'].includes(item.status))
        || (adminStatusFilter === 'Rejected' && ['rejected','suspended'].includes(item.status));
      return matchesSearch && matchesStatus;
    });
    const count = (statuses: VerificationStatus[]) => verificationQueue.filter((item) => statuses.includes(item.status)).length;
    const statusLabel = (status: VerificationStatus) => ({ not_requested: 'Not requested', pending_review: 'Pending review', awaiting_code: 'Awaiting email code', auto_verified_demo: 'Auto-check · Demo', verified: 'Verified', needs_info: 'Needs information', rejected: 'Rejected', suspended: 'Suspended' }[status]);
    return <>
      <SectionTitle eyebrow="PLATFORM CONTROL CENTRE" title="Verification management" description="Automate straightforward checks and send uncertain cases to an administrator." action={<div className="admin-title-actions"><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('companies')}><Building2 size={14}/> Company verification</button><button className="button button-outline button-small" onClick={() => setAdminWorkspaceTab('ads')}><Megaphone size={14}/> Ad review</button><span className="admin-demo-pill"><ShieldCheck size={13}/> Local Super Admin demo</span></div>} />
      <div className="admin-demo-warning"><AlertTriangle size={17}/><div><strong>Prototype admin workspace</strong><span>Actions in this screen are stored in this browser only. In production, admin access, approval decisions and verification evidence must be enforced by the backend. Never issue a live badge from user-entered details alone.</span></div></div>
      <div className="verification-admin-stats">
        <div className="verification-admin-stat"><span>Needs review</span><strong>{count(['pending_review','awaiting_code','needs_info'])}</strong><small>Manual attention</small></div>
        <div className="verification-admin-stat"><span>Verified</span><strong>{count(['verified'])}</strong><small>Admin approved</small></div>
        <div className="verification-admin-stat"><span>Auto-check demos</span><strong>{count(['auto_verified_demo'])}</strong><small>Not live credentials</small></div>
        <div className="verification-admin-stat"><span>Rejected / suspended</span><strong>{count(['rejected','suspended'])}</strong><small>Closed or revoked</small></div>
      </div>
      <div className="verification-admin-panel">
        <div className="verification-admin-toolbar"><div><h2>Verification requests</h2><p>Review evidence, approve, reject or request more information.</p></div><div className="verification-admin-controls"><div className="admin-search"><Search size={15}/><input value={adminSearch} onChange={(event) => setAdminSearch(event.target.value)} placeholder="Search name, company or reference"/></div><select value={adminStatusFilter} onChange={(event) => setAdminStatusFilter(event.target.value as typeof adminStatusFilter)}><option>Needs review</option><option>All</option><option>Verified</option><option>Rejected</option></select></div></div>
        {filtered.length ? <div className="verification-admin-list">{filtered.map((item) => <article className="verification-admin-card" key={item.reference || item.id}>
          <div className="verification-admin-card-head"><div><div className="verification-request-person"><Avatar initials={initialsFromName(item.requesterName || 'Member')} tone="blue" size="sm"/><div><strong>{item.requesterName || 'Member'}</strong><small>{item.requesterRole || item.category} · {item.reference}</small></div></div></div><span className={`admin-status-badge status-${item.status}`}>{statusLabel(item.status)}</span></div>
          <div className="verification-admin-fields"><div><span>Verification type</span><strong>{item.category}</strong></div><div><span>Organisation</span><strong>{item.organisation}</strong></div><div><span>Work email</span><strong>{item.workEmail}</strong></div><div><span>Website</span><strong>{item.website || 'Not provided'}</strong></div></div>
          {item.autoCheck && <div className="verification-check-results"><strong><ShieldCheck size={14}/> Automated pre-check results</strong><div className="verification-check-grid"><span className={item.autoCheck.validEmail ? 'check-pass' : 'check-fail'}>{item.autoCheck.validEmail ? '✓' : '×'} Email format</span><span className={item.autoCheck.businessEmail ? 'check-pass' : 'check-fail'}>{item.autoCheck.businessEmail ? '✓' : '×'} Business domain</span><span className={item.autoCheck.validWebsite ? 'check-pass' : 'check-fail'}>{item.autoCheck.validWebsite ? '✓' : '×'} Website format</span><span className={item.autoCheck.domainMatch ? 'check-pass' : 'check-fail'}>{item.autoCheck.domainMatch ? '✓' : '×'} Domain match</span></div></div>}
          {item.notes && <p className="verification-admin-notes">{item.notes}</p>}{item.reviewNote && <div className="verification-admin-review-note"><strong>System / review note:</strong> {item.reviewNote}</div>}
          <div className="verification-admin-actions"><input aria-label={`Admin note for ${item.requesterName || 'member'}`} value={adminNoteDraft} onChange={(event) => setAdminNoteDraft(event.target.value)} placeholder="Decision note (optional)"/>{['pending_review','awaiting_code','needs_info','auto_verified_demo'].includes(item.status) && <><button className="button button-outline button-small" onClick={() => updateVerificationDecision(item,'needs_info',adminNoteDraft || 'Please provide additional evidence of your affiliation.')}>Request info</button><button className="button button-danger button-small" onClick={() => updateVerificationDecision(item,'rejected',adminNoteDraft || 'The submitted evidence was insufficient.')}>Reject</button><button className="button button-primary button-small" onClick={() => updateVerificationDecision(item,'verified',adminNoteDraft || 'Evidence reviewed and approved by administrator.')}>Approve</button></>}{item.status === 'verified' && <button className="button button-danger button-small" onClick={() => updateVerificationDecision(item,'suspended',adminNoteDraft || 'Verification suspended by administrator.')}>Revoke</button>}</div>
        </article>)}</div> : <div className="verification-admin-empty"><ShieldCheck size={28}/><strong>No requests found</strong><span>Try another search or status filter.</span></div>}
      </div>
      <p className="admin-demo-footnote">Automation in this build checks email syntax, public email-provider domains and whether the submitted work-email domain matches the website domain. A local test code simulates mailbox confirmation. It does not contact the mailbox, prove employment or validate a legal entity.</p>
    </>;
  };

  const updateSetting = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const renderSettings = () => (
    <>
      <SectionTitle eyebrow="YOUR CONTROL CENTRE" title="Settings" description="Manage your account, privacy, notifications and personal preferences." />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {([['account','Account'],['privacy','Privacy & visibility'],['notifications','Notifications'],['preferences','Preferences'],['data','Data & storage']] as const).map(([key,label]) => <button key={key} className={settingsSection === key ? 'settings-nav-item active' : 'settings-nav-item'} onClick={() => setSettingsSection(key)}>{key === 'account' ? <UserPlus size={17}/> : key === 'privacy' ? <ShieldCheck size={17}/> : key === 'notifications' ? <Bell size={17}/> : key === 'preferences' ? <Globe2 size={17}/> : <Database size={17}/>}<span>{label}</span><ChevronRight size={15}/></button>)}
          <button className="settings-nav-item" onClick={() => { setAppearanceOpen(true); showToast('Use the appearance controls in the top bar to update your theme.'); }}><Palette size={17}/><span>Appearance & colours</span><ChevronRight size={15}/></button>
        </nav>
        <section className="settings-panel">
          {settingsSection === 'account' && <>
            <div className="settings-panel-heading"><div><h2>Account information</h2><p>Your professional identity on the network.</p></div><button className="button button-outline button-small" onClick={() => { setProfileDraft(profile); setModal('profile'); }}>Edit profile</button></div>
            <div className="settings-identity-row"><Avatar initials={profile.initials} tone={profile.tone} size="lg" image={profile.avatarUrl}/><div><strong>{profile.name}</strong><span>{profile.role}</span></div><span className="settings-verified"><ShieldCheck size={14}/> Profile</span></div>
            <div className="settings-fields-grid"><div><span>Company</span><strong>{profile.company || 'Not added'}</strong></div><div><span>Location</span><strong>{profile.location || 'Not added'}</strong></div><div><span>Website</span><strong>{profile.website || 'Not added'}</strong></div><div><span>Language</span><strong>{settings.language}</strong></div></div>
            <div className="account-email-edit-row"><label><span>Account contact email</span><input type="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} placeholder="name@example.com"/></label><button className="button button-outline button-small" onClick={saveAccountEmail}>Save email</button></div>
            <div className="account-local-mode-note"><ShieldCheck size={15}/><span>{hasSharedNetworkSession() ? 'You are signed in to your shared NETWORK account. Your email is used for sign-in and is never shown in public search.' : 'This is a browser-only demo identity. Create a NETWORK account to make your profile searchable across devices.'}</span></div>
            <div className="settings-divider"/>
            <div className="settings-panel-heading"><div><h2>Profiles on this device</h2><p>Switch between saved browser workspaces. Your NETWORK account remains the same across devices.</p></div><button className="button button-outline button-small" onClick={() => { setAuthView('create'); setIsAuthenticated(false); }}><Plus size={14}/> Create account</button></div>
            <div className="local-account-list">{localAccounts.map((account) => <div className="local-account-row" key={account.id}><Avatar initials={initialsFromName(account.profile.name)} tone={account.profile.tone} size="sm" image={account.profile.avatarUrl}/><div className="local-account-copy"><strong>{account.profile.name}</strong><small>{account.email || 'No email linked'} · {account.profile.role}</small></div>{account.id === activeAccountId ? <span className="local-account-current">Current</span> : <button className="button button-outline button-small" onClick={() => switchLocalAccount(account.id)}>Switch</button>}<button className="local-account-remove" title={`Remove ${account.profile.name}`} aria-label={`Remove ${account.profile.name}`} onClick={() => removeLocalIdentity(account.id)}><Trash2 size={14}/></button></div>)}</div>
            <div className="settings-divider"/>
            <div className="settings-panel-heading"><div><h2>Current session</h2><p>{hasSharedNetworkSession() ? 'Your shared NETWORK account is active on this browser.' : 'This is a local demo session on this browser.'}</p></div><span className="session-current-pill"><span/> Active on this device</span></div>
            <div className="account-session-card"><div className="account-session-icon"><Globe2 size={19}/></div><div className="account-session-copy"><strong>This browser</strong><small>{typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 105) : 'Current browser'} · Local prototype session</small><small>Last active: just now</small></div><span className="session-current-label">Current</span></div>
            <div className="settings-preference-card"><div><strong>Sign out of this device</strong><small>End this browser session. Your NETWORK account and shared records remain on the server.</small></div><button className="button button-outline button-small" onClick={signOutLocalAccount}><ArrowDownLeft size={14}/> Sign out</button></div>
            <div className="settings-divider"/><div className="settings-panel-heading"><div><h2>Account preferences</h2><p>Choose your regional defaults.</p></div></div>
            <label className="settings-field"><span>Language</span><select value={settings.language} onChange={(e) => updateSetting('language', e.target.value)}><option>English</option><option>Arabic</option><option>Hindi</option><option>French</option><option>Spanish</option></select></label>
            <label className="settings-field"><span>Time zone</span><select value={settings.timezone} onChange={(e) => updateSetting('timezone', e.target.value)}><option value="Asia/Kolkata">Asia/Kolkata (IST)</option><option value="Asia/Dubai">Asia/Dubai (GST)</option><option value="Asia/Riyadh">Asia/Riyadh</option><option value="Asia/Singapore">Asia/Singapore</option><option value="Europe/London">Europe/London</option><option value="America/New_York">America/New_York</option></select></label>
            <div className="settings-divider"/><div className="settings-panel-heading"><div><h2>Verification</h2><p>Request a review of your professional identity or company affiliation.</p></div></div>
            <div className="settings-preference-card"><div><strong>{verification.status === 'verified' ? 'Administrator verified' : verification.status === 'auto_verified_demo' ? 'Automatic checks passed · Demo' : ['pending_review','awaiting_code','needs_info'].includes(verification.status) ? 'Verification in progress' : verification.status === 'rejected' ? 'Verification declined' : 'Get verified'}</strong><small>{verification.reference ? `Reference: ${verification.reference} · ${verification.reviewNote || 'Check your request status.'}` : 'Automatic checks can confirm domain consistency; uncertain cases go to review.'}</small></div><button className="button button-outline button-small" onClick={() => { setVerificationDraft({ ...defaultVerification, ...verification }); setVerificationCodeDraft(''); setModal('verification'); }}>{['pending_review','awaiting_code','needs_info'].includes(verification.status) ? 'View request' : 'Start verification'}</button></div>
            <div className="settings-divider"/><div className="settings-panel-heading"><div><h2>Platform administration</h2><p>Manage verification requests in the local prototype.</p></div></div><div className="settings-preference-card admin-shortcut-card"><div><strong>Verification management</strong><small>{verificationQueue.filter((item) => ['pending_review','awaiting_code','needs_info'].includes(item.status)).length} requests need attention. Admin controls are demonstration-only until server-side roles are connected.</small></div><button className="button button-primary button-small" onClick={() => navigate('admin')}><ClipboardCheck size={14}/> Open admin console</button></div>
            <div className="settings-divider"/><div className="settings-panel-heading"><div><h2>Your data</h2><p>Download a copy of the information stored in this browser prototype.</p></div></div>
            <div className="settings-preference-card"><div><strong>Download my data</strong><small>Export your local profile, preferences, posts, events, connections and demo messages as JSON.</small></div><button className="button button-outline button-small" onClick={exportMyData}><Download size={14}/> Export</button></div>
            <div className="settings-preference-card danger-zone-card"><div><strong>Remove current local identity</strong><small>Remove {profile.name} from the local profile switcher. Shared demo activity is not erased; use Data & storage to clear all prototype data.</small></div><button className="button button-danger button-small" onClick={() => removeLocalIdentity(activeAccountId)}><Trash2 size={14}/> Remove identity</button></div>
            <div className="settings-note"><ShieldCheck size={15}/> NETWORK sign-in is handled by the shared account service. Password-reset email, email ownership verification and account deletion workflows must be configured before public launch.</div>
          </>}

          {settingsSection === 'privacy' && <>
            <div className="settings-panel-heading"><div><h2>Privacy & visibility</h2><p>You decide how people can discover and contact you.</p></div></div>
            <label className="settings-field"><span><strong>Profile visibility</strong><small>Choose who can view your professional profile.</small></span><select value={settings.profileVisibility} onChange={(e) => updateSetting('profileVisibility', e.target.value as UserSettings['profileVisibility'])}><option>Public</option><option>Connections only</option></select></label>
            <label className="settings-field"><span><strong>Who can send connection requests?</strong><small>Control who can invite you into their network.</small></span><select value={settings.connectionRequestPolicy} onChange={(e) => updateSetting('connectionRequestPolicy', e.target.value as UserSettings['connectionRequestPolicy'])}><option value="Everyone">Everyone</option><option value="Mutual connections">People with mutual connections</option><option value="Nobody">Nobody</option></select></label>
            <div className="settings-divider"/>
            <div className="settings-switch-row"><div><strong>Appear in people discovery</strong><small>Allow other members to find you in search and recommendations.</small></div><button className={`settings-switch ${settings.showInDiscovery ? 'on' : ''}`} role="switch" aria-checked={settings.showInDiscovery} onClick={() => updateSetting('showInDiscovery', !settings.showInDiscovery)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>Show online status</strong><small>Let your connections know when you're active.</small></div><button className={`settings-switch ${settings.showOnlineStatus ? 'on' : ''}`} role="switch" aria-checked={settings.showOnlineStatus} onClick={() => updateSetting('showOnlineStatus', !settings.showOnlineStatus)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>Allow messages from new connections</strong><small>Permit people you accept to start a conversation.</small></div><button className={`settings-switch ${settings.allowMessages ? 'on' : ''}`} role="switch" aria-checked={settings.allowMessages} onClick={() => updateSetting('allowMessages', !settings.allowMessages)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>Nearby visibility</strong><small>Control whether other members can discover you in nearby networking.</small></div><button className={`settings-switch ${nearbyEnabled ? 'on' : ''}`} role="switch" aria-checked={nearbyEnabled} onClick={() => setNearbyEnabled((v) => !v)}><span/></button></div><div className="settings-switch-row"><div><strong>Allow nearby invitations</strong><small>Let members send you a nearby networking invitation.</small></div><button className={`settings-switch ${nearbyAllowInvites ? 'on' : ''}`} role="switch" aria-checked={nearbyAllowInvites} onClick={() => setNearbyAllowInvites((v) => !v)}><span/></button></div><div className="settings-switch-row"><div><strong>Share approximate area</strong><small>Never show an exact pin or precise device coordinates.</small></div><button className={`settings-switch ${nearbyShareApproximate ? 'on' : ''}`} role="switch" aria-checked={nearbyShareApproximate} onClick={() => setNearbyShareApproximate((v) => !v)}><span/></button></div>
            <p className="settings-note"><ShieldCheck size={15}/> These are local prototype preferences. Live privacy enforcement will be implemented in the backend before public launch.</p>
          </>}
          {settingsSection === 'notifications' && <>
            <div className="settings-panel-heading"><div><h2>Notification preferences</h2><p>Choose which updates you want to receive.</p></div></div>
            <div className="settings-switch-row"><div><strong>Connection updates by email</strong><small>Requests, acceptances and new introductions.</small></div><button className={`settings-switch ${settings.emailConnectionUpdates ? 'on' : ''}`} role="switch" aria-checked={settings.emailConnectionUpdates} onClick={() => updateSetting('emailConnectionUpdates', !settings.emailConnectionUpdates)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>Event reminders by email</strong><small>Reminders for events you've joined.</small></div><button className={`settings-switch ${settings.emailEventReminders ? 'on' : ''}`} role="switch" aria-checked={settings.emailEventReminders} onClick={() => updateSetting('emailEventReminders', !settings.emailEventReminders)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>New message notifications</strong><small>In-app notifications for incoming messages.</small></div><button className={`settings-switch ${settings.pushMessages ? 'on' : ''}`} role="switch" aria-checked={settings.pushMessages} onClick={() => updateSetting('pushMessages', !settings.pushMessages)}><span/></button></div>
            <div className="settings-switch-row"><div><strong>Connection request notifications</strong><small>In-app updates when someone wants to connect.</small></div><button className={`settings-switch ${settings.pushConnections ? 'on' : ''}`} role="switch" aria-checked={settings.pushConnections} onClick={() => updateSetting('pushConnections', !settings.pushConnections)}><span/></button></div>
            <div className="settings-divider"/><div className="settings-panel-heading"><div><h2>Activity centre categories</h2><p>Choose which updates appear in your in-app activity centre.</p></div></div>
            {([['inAppConnections','Connection activity','Requests, acceptances and introductions.'],['inAppMessages','Message activity','New message and message-request updates.'],['inAppEvents','Event activity','RSVP confirmations, event changes and reminders.'],['inAppCompanies','Company activity','Updates from organisations you follow.'],['inAppContent','Content activity','Comments, mentions and relevant content updates.'],['inAppAdvertising','Advertising activity','Campaign submissions, reviews and status changes.'],['inAppAccount','Account activity','Verification and account-security updates.']] as const).map(([key,title,description]) => <div className="settings-switch-row" key={key}><div><strong>{title}</strong><small>{description}</small></div><button className={`settings-switch ${settings[key] ? 'on' : ''}`} role="switch" aria-checked={settings[key]} onClick={() => updateSetting(key, !settings[key])}><span/></button></div>)}

            <p className="settings-note">Preferences are saved in this browser. Actual email and push delivery requires backend notification services.</p>
          </>}
          {settingsSection === 'preferences' && <>
            <div className="settings-panel-heading"><div><h2>Application preferences</h2><p>Personalise your networking experience.</p></div></div>
            <div className="settings-preference-card"><div><strong>Appearance</strong><small>Choose day or night mode and your preferred accent colour.</small></div><button className="button button-outline button-small" onClick={() => setAppearanceOpen(true)}><Palette size={15}/> Open appearance</button></div>
            <div className="settings-preference-card"><div><strong>Nearby networking</strong><small>{nearbyEnabled ? 'Your nearby availability is enabled in this demo.' : 'You are currently hidden from nearby discovery.'}</small></div><button className={`settings-switch ${nearbyEnabled ? 'on' : ''}`} role="switch" aria-checked={nearbyEnabled} onClick={() => setNearbyEnabled((v) => !v)}><span/></button></div>
            <div className="settings-preference-card"><div><strong>Saved posts</strong><small>{savedPosts.length} items in your personal library.</small></div><button className="button button-outline button-small" onClick={() => navigate('saved')}>Open saved items</button></div>
            <div className="settings-preference-card"><div><strong>Reset local preferences</strong><small>Restore account settings and appearance to their defaults.</small></div><button className="button button-outline button-small" onClick={() => { setSettings(defaultSettings); setTheme('light'); setAccentColor('#10B981'); showToast('Local preferences restored.'); }}>Reset preferences</button></div>
          </>}
          {settingsSection === 'data' && (() => { const storage = localDataGateway.getDiagnostics(); const workspace = getWorkspaceDiagnostics(activeAccountId); return <>
            <div className="settings-panel-heading"><div><h2>Data & storage</h2><p>Manage the information saved by this prototype in your browser.</p></div><span className="storage-mode-pill"><HardDrive size={13}/> {storage.mode === 'browser-storage' ? 'Local browser storage' : 'Temporary memory mode'}</span></div>
            <div className="storage-diagnostics-grid"><div className="storage-diagnostic-card"><span>Saved records</span><strong>{storage.entryCount}</strong><small>App data keys</small></div><div className="storage-diagnostic-card"><span>Estimated storage</span><strong>{storage.estimatedSizeLabel}</strong><small>Approximate JSON and key size</small></div><div className="storage-diagnostic-card"><span>Last backup</span><strong>{storage.lastBackupAt ? new Date(storage.lastBackupAt).toLocaleDateString() : 'Not yet'}</strong><small>{storage.lastBackupAt ? new Date(storage.lastBackupAt).toLocaleTimeString() : 'Export a backup to protect your work'}</small></div><div className="storage-diagnostic-card"><span>Active workspace</span><strong>{workspace.scopedEntries} private records</strong><small>{workspace.estimatedSizeLabel} · {profile.name}</small></div></div>
            <div className="storage-info-banner"><Database size={17}/><div><strong>Your data stays on this device</strong><span>Private workspace records are separated by local profile. Public demo posts, events and company directory records are shared inside this browser to simulate a network. Nothing syncs to other devices or real members yet. Export a backup before clearing browser data or moving computers.</span></div></div>
            <div className="storage-diagnostics-grid api-status-grid"><div className="storage-diagnostic-card"><span>Data API</span><strong>{networkApi.health().data.status === 'ready' ? 'Operational' : 'Limited'}</strong><small>Local adapter · contract v2.4</small></div><div className="storage-diagnostic-card"><span>Provider</span><strong>Browser storage</strong><small>No external service configured</small></div><div className="storage-diagnostic-card"><span>Cross-device sync</span><strong>Not connected</strong><small>Local prototype only</small></div><div className="storage-diagnostic-card"><span>Account context</span><strong>{activeAccountId}</strong><small>Current local workspace</small></div><div className="storage-diagnostic-card"><span>Realtime</span><strong>{localRealtime.diagnostics().sameBrowserTabs ? 'Same-browser tabs' : 'Current tab only'}</strong><small>Local event bus · no cross-device delivery</small></div><div className="storage-diagnostic-card"><span>Shared Network API</span><strong>Optional · Local service</strong><small>Managed by the shared network launcher</small></div></div>
            <div className="settings-preference-card"><div><strong>Export a complete backup</strong><small>Download profile, preferences, posts, events, connections, messages, companies, campaigns and other local app records in one JSON file.</small></div><button className="button button-primary button-small" onClick={exportMyData}><Download size={14}/> Export backup</button></div>
            <div className="settings-preference-card"><div><strong>Restore from backup</strong><small>Import a previously exported Global Networking App JSON backup. Existing local app data will be replaced.</small></div><button className="button button-outline button-small" onClick={() => importBackupInputRef.current?.click()}><Upload size={14}/> Import backup</button></div>
            <input ref={importBackupInputRef} type="file" accept="application/json,.json" className="storage-import-input" onChange={(event) => void importMyData(event.target.files?.[0])}/>
            <div className="settings-preference-card"><div><strong>Refresh storage information</strong><small>Recalculate the number and approximate size of records currently saved in this browser.</small></div><button className="button button-outline button-small" onClick={() => forceStorageRefresh()}><RefreshCw size={14}/> Refresh</button></div>
            <div className="settings-preference-card danger-zone-card"><div><strong>Clear local prototype data</strong><small>Remove local app data from this browser and reload the prototype. Export a backup first. This does not delete an online account.</small></div><button className="button button-danger button-small" onClick={clearLocalDemoData}><Trash2 size={14}/> Clear data</button></div>
          </>; })()}
          <div className="settings-saved-indicator"><CheckCircle2 size={14}/> Changes save automatically on this device.</div>
        </section>
      </div>
    </>
  );

  const renderAuthGate = () => (
    <div className="auth-gate app-shell" data-theme={theme} style={shellStyle}>
      <div className="auth-aurora auth-aurora-one"/><div className="auth-aurora auth-aurora-two"/>
      <header className="auth-gate-topbar"><div className="brand-row"><div className="brand-mark"><Globe2 size={20}/></div><div className="brand-word">network<span>.</span><small>YOUR WORLD, CONNECTED</small></div></div><div className="auth-topbar-actions"><button className="appearance-mode-button" onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}><>{theme === 'light' ? <Moon size={16}/> : <Sun size={16}/>}<span>{theme === 'light' ? 'Night mode' : 'Day mode'}</span></></button><button className="appearance-palette-button" onClick={() => setAppearanceOpen((open) => !open)}><Palette size={16}/><span>Colours</span></button></div></header>
      {appearanceOpen && <div className="auth-appearance-panel"><strong>Choose your accent</strong><div className="accent-swatches">{accentPresets.map((preset) => <button key={preset.value} className={`accent-swatch ${accentColor.toLowerCase() === preset.value.toLowerCase() ? 'selected' : ''}`} style={{ backgroundColor: preset.value }} onClick={() => setAccentColor(preset.value)} aria-label={preset.name}/>)}</div><label className="custom-accent-row"><span>Custom colour</span><input type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)}/></label></div>}
      <main className="auth-gate-main"><div className="auth-gate-copy"><span className="eyebrow">ONE GLOBAL B2B ACCOUNT</span><h1>Network.<br/><em>Connect. Trade. Grow.</em></h1><p>One account gives you access to business discovery, opportunities, events, companies and professional connections.</p><div className="auth-gate-points"><span><Users size={15}/> Global professional network</span><span><CalendarDays size={15}/> One identity across events</span><span><Megaphone size={15}/> Share and promote your work</span></div></div>
        <section className="auth-card"><div className="auth-card-heading"><div><span className="eyebrow">NETWORK ACCOUNT</span><h2>{authView === 'create' ? 'Create your account' : authView === 'recover' ? 'Find a saved demo profile' : 'Welcome back'}</h2><p>{authView === 'create' ? 'One registration creates your account and searchable professional profile.' : authView === 'recover' ? 'Open a demo identity saved in this browser.' : 'Sign in to access your profile and business workspace on any device.'}</p></div><span className="auth-card-icon"><ShieldCheck size={21}/></span></div>
          {authView === 'signin' && <><label className="auth-field">Email address<input type="email" autoComplete="email" value={authEmailDraft} onChange={(event) => setAuthEmailDraft(event.target.value)} placeholder="name@example.com" required/></label><label className="auth-field">Password<input type="password" autoComplete="current-password" value={authPasswordDraft} onChange={(event) => setAuthPasswordDraft(event.target.value)} placeholder="Your NETWORK password" required minLength={10}/></label><button className="button button-primary auth-submit" disabled={authBusy} onClick={() => void signInToLocalAccount(authEmailDraft, authPasswordDraft)}>{authBusy ? 'Signing in…' : 'Sign in to NETWORK'} <ArrowRight size={15}/></button><div className="auth-card-links"><button onClick={() => { setSignupNameDraft(profile.name || ''); setSignupEmailDraft(accountEmail || ''); setSignupRoleDraft(profile.role || 'Founder / Professional'); setSignupCompanyDraft(profile.company || ''); setSignupLocationDraft(profile.location || ''); setAuthView('create'); }}>Create a NETWORK account</button><button onClick={() => setAuthView('recover')}>Open a saved demo profile</button></div></>}
          {authView === 'create' && <><div className="auth-form-grid"><label className="auth-field">Full name<input autoComplete="name" value={signupNameDraft} onChange={(event) => setSignupNameDraft(event.target.value)} placeholder="Your full name" required/></label><label className="auth-field">Email address<input type="email" autoComplete="email" value={signupEmailDraft} onChange={(event) => setSignupEmailDraft(event.target.value)} placeholder="name@example.com" required/></label><label className="auth-field auth-field-wide">Password<input type="password" autoComplete="new-password" value={signupPasswordDraft} onChange={(event) => setSignupPasswordDraft(event.target.value)} placeholder="At least 10 characters" minLength={10} required/></label><label className="auth-field">Professional headline<input value={signupRoleDraft} onChange={(event) => setSignupRoleDraft(event.target.value)} placeholder="Founder, Consultant, Designer..."/></label><label className="auth-field">Company<input value={signupCompanyDraft} onChange={(event) => setSignupCompanyDraft(event.target.value)} placeholder="Company or Independent"/></label><label className="auth-field auth-field-wide">City and country<input value={signupLocationDraft} onChange={(event) => setSignupLocationDraft(event.target.value)} placeholder="e.g. Dubai, UAE"/></label></div><button className="button button-primary auth-submit" disabled={authBusy} onClick={() => void createLocalAccount()}>{authBusy ? 'Creating account…' : 'Create account & profile'} <ArrowRight size={15}/></button><div className="auth-card-links"><button onClick={() => setAuthView('signin')}>Already have an account? Sign in</button></div></>}
          {authView === 'recover' && <><div className="auth-recovery-note"><ShieldCheck size={15}/> These are browser-only demo profiles. They are not NETWORK accounts and cannot receive global connections. To use NETWORK across devices, create or sign in to a NETWORK account.</div><div className="auth-saved-accounts">{localAccounts.map((account) => <button key={account.id} className="auth-saved-account" onClick={() => { switchLocalAccount(account.id); setIsAuthenticated(true); networkApi.session.setAuthenticated(true); }}><Avatar initials={initialsFromName(account.profile.name)} tone={account.profile.tone} size="md" image={account.profile.avatarUrl}/><span><strong>{account.profile.name}</strong><small>Browser demo · {account.email || 'No email'}</small></span><ArrowRight size={15}/></button>)}</div><div className="auth-card-links"><button onClick={() => setAuthView('signin')}>Back to sign in</button></div></>}
          <div className="auth-prototype-disclaimer"><ShieldCheck size={14}/> NETWORK accounts and searchable profiles are stored by the shared account service. Demo profiles remain local to this browser and are clearly separated.</div>
        </section></main>
      <footer className="auth-gate-footer">© {new Date().getFullYear()} NETWORK · One account across your business network</footer>
    </div>
  );

  if (!isAuthenticated) return renderAuthGate();

  return (
    <div className="app-shell" data-theme={theme} style={shellStyle}>
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row"><div className="brand-mark"><Globe2 size={20} /></div><div className="brand-word">network<span>.</span><small>YOUR WORLD, CONNECTED</small></div><button className="sidebar-close" onClick={() => setMobileMenuOpen(false)}><X size={18} /></button></div>
        <div className="sidebar-profile"><Avatar initials={profile.initials} tone={profile.tone} size="md" image={profile.avatarUrl}/><div><strong>{profile.name}</strong><span>View your profile</span></div><button className="icon-button subtle" onClick={() => navigate('profile')}><ChevronRight size={16} /></button></div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav">{navItems.map((item) => { const Icon = item.icon; return <button key={item.key} className={`nav-item ${page === item.key ? 'nav-active' : ''}`} onClick={() => navigate(item.key)}><Icon size={18} /><span>{item.label}</span>{item.key === 'messages' && messageRequests.length > 0 && <span className="nav-count-pill">{messageRequests.length}</span>}{item.key === 'network' && hasSharedNetworkSession() && sharedReceivedRequests.length > 0 && <span className="nav-count-pill">{sharedReceivedRequests.length}</span>}{item.key === 'activity' && unreadActivityCount > 0 && <span className="nav-count-pill">{unreadActivityCount > 99 ? '99+' : unreadActivityCount}</span>}</button>; })}</nav>
        <div className="sidebar-divider" />
        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="sidebar-nav"><button className={`nav-item ${page === 'promote' ? 'nav-active' : ''}`} onClick={() => navigate('promote')}><Megaphone size={18} /><span>Promote content</span><span className="new-pill">NEW</span></button><button className={`nav-item ${page === 'saved' ? 'nav-active' : ''}`} onClick={() => navigate('saved')}><Bookmark size={18} /><span>Saved items</span></button><button className={`nav-item ${page === 'settings' ? 'nav-active' : ''}`} onClick={() => navigate('settings')}><Settings size={18} /><span>Settings</span></button><button className={`nav-item ${page === 'admin' ? 'nav-active' : ''}`} onClick={() => { setAdminWorkspaceTab('members'); navigate('admin'); }}><ClipboardCheck size={18} /><span>Admin console</span><span className="nav-count-pill">{verificationQueue.filter((item) => ['pending_review','awaiting_code','needs_info'].includes(item.status)).length + companies.filter((company) => ['pending_review','needs_info'].includes(company.verificationStatus)).length + campaigns.filter((campaign) => campaign.status === 'Pending review').length}</span></button></nav>
        <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-card-icon"><Sparkles size={16} /></div><strong>Your network, growing.</strong><p>Discover people and opportunities around the world.</p><button onClick={() => navigate('discover')}>Explore network <ArrowRight size={14} /></button></div><button className="help-link" onClick={() => setModal('help')}><CircleHelp size={16} /> Help & support</button><div className="sidebar-version">NETWORK B2B · V3.0</div></div>
      </aside>
      {mobileMenuOpen && <button className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" />}
      <div className="main-shell">
        <header className="topbar linkedin-topbar">
          <div className="topbar-left">
            <button className="mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation"><Menu size={20}/></button>
            <button className="topbar-brand" onClick={() => navigate('home')} aria-label="Network home">
              <span className="brand-mark"><Globe2 size={19}/></span>
              <span className="brand-word">network<span>.</span></span>
            </button>
            <label className="global-search global-search-b2b"><Search size={17}/><input value={search} onChange={(event) => { setSearch(event.target.value); if (page !== 'discover') setPage('discover'); }} onFocus={() => { if (page !== 'discover') setPage('discover'); }} placeholder="Search people, companies, products, suppliers, events..." aria-label="Search the business network"/></label>
          </div>
          <nav className="top-navigation" aria-label="Primary navigation">
            <button className={`top-nav-item ${page === 'home' ? 'active' : ''}`} onClick={() => navigate('home')} aria-current={page === 'home' ? 'page' : undefined}><House size={19}/><span>Home</span></button>
            <button className={`top-nav-item ${page === 'network' || page === 'shared' ? 'active' : ''}`} onClick={() => navigate('network')} aria-current={page === 'network' || page === 'shared' ? 'page' : undefined}><Users size={19}/><span>My Network</span>{hasSharedNetworkSession() && sharedReceivedRequests.length > 0 && <i className="top-nav-count">{sharedReceivedRequests.length}</i>}</button>
            <button className={`top-nav-item ${page === 'discover' || page === 'nearby' ? 'active' : ''}`} onClick={() => navigate('discover')} aria-current={page === 'discover' || page === 'nearby' ? 'page' : undefined}><Compass size={19}/><span>Discover</span></button>
            <button className={`top-nav-item ${page === 'opportunities' ? 'active' : ''}`} onClick={() => navigate('opportunities')} aria-current={page === 'opportunities' ? 'page' : undefined}><BriefcaseBusiness size={19}/><span>Opportunities</span></button>
            <button className={`top-nav-item ${page === 'events' || page === 'organizer' ? 'active' : ''}`} onClick={() => navigate('events')} aria-current={page === 'events' || page === 'organizer' ? 'page' : undefined}><CalendarDays size={19}/><span>Events</span></button>
            <button className={`top-nav-item ${page === 'messages' ? 'active' : ''}`} onClick={() => navigate('messages')} aria-current={page === 'messages' ? 'page' : undefined}><MessageCircle size={19}/><span>Messages</span>{messageRequests.length > 0 && <i className="top-nav-count">{messageRequests.length}</i>}</button>
            <button className={`top-nav-item ${page === 'companies' ? 'active' : ''}`} onClick={() => navigate('companies')} aria-current={page === 'companies' ? 'page' : undefined}><Building2 size={19}/><span>Companies</span></button>
            <div className="more-navigation-wrap" onBlur={(event) => { const nextTarget = event.relatedTarget as Node | null; if (!nextTarget || !event.currentTarget.contains(nextTarget)) setMoreNavOpen(false); }}>
              <button className={`top-nav-item ${moreNavOpen || ['content','nearby','shared','opportunities','organizer','activity','promote','saved','settings','admin'].includes(page) ? 'active' : ''}`} onClick={() => { setMoreNavOpen((open) => !open); setProfileMenuOpen(false); setNotificationsOpen(false); setAppearanceOpen(false); }} aria-expanded={moreNavOpen} aria-haspopup="menu"><MoreHorizontal size={20}/><span>More</span><ChevronDown size={11}/></button>
              {moreNavOpen && <div className="more-navigation-popover" role="menu" aria-label="More navigation">
                <div className="more-navigation-heading">MORE FROM NETWORK</div>
                <button role="menuitem" className={page === 'opportunities' ? 'is-current' : ''} onClick={() => navigate('opportunities')}><BriefcaseBusiness size={16}/><span>Business opportunities</span></button>
                <button role="menuitem" onClick={() => navigate('content')}><Newspaper size={16}/><span>Content hub</span></button>
                <button role="menuitem" onClick={() => navigate('nearby')}><MapPin size={16}/><span>Nearby networking</span></button>
                <button role="menuitem" onClick={() => navigate('shared')}><Globe2 size={16}/><span>Shared Network</span></button>
                <button role="menuitem" onClick={() => navigate('organizer')}><BriefcaseBusiness size={16}/><span>Organiser workspace</span></button>
                <button role="menuitem" onClick={() => navigate('activity')}><Bell size={16}/><span>Activity</span>{unreadActivityCount > 0 && <i>{unreadActivityCount}</i>}</button>
                <div className="more-navigation-divider"/>
                <button role="menuitem" onClick={() => navigate('promote')}><Megaphone size={16}/><span>Promote content</span></button>
                <button role="menuitem" onClick={() => navigate('saved')}><Bookmark size={16}/><span>Saved items</span></button>
                <button role="menuitem" onClick={() => navigate('settings')}><Settings size={16}/><span>Settings</span></button>
                <button role="menuitem" onClick={() => { setAdminWorkspaceTab('members'); navigate('admin'); }}><ClipboardCheck size={16}/><span>Admin console</span></button>
              </div>}
            </div>
          </nav>
          <div className="topbar-right">
            <button className="appearance-mode-button" onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`} title={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`}>
              {theme === 'light' ? <Moon size={16}/> : <Sun size={16}/>}<span>{theme === 'light' ? 'Night' : 'Day'}</span>
            </button>
            <div className="appearance-control-wrap">
              <button className={`appearance-palette-button ${appearanceOpen ? 'is-open' : ''}`} onClick={() => { setAppearanceOpen((open) => !open); setMoreNavOpen(false); setNotificationsOpen(false); setProfileMenuOpen(false); }} aria-label="Choose appearance colour" aria-expanded={appearanceOpen} title="Personalise colours"><Palette size={16}/><span>Colours</span></button>
              {appearanceOpen && <div className="appearance-popover" role="dialog" aria-label="Appearance settings">
                <div className="appearance-popover-head"><div><span className="eyebrow">PERSONALISE YOUR SPACE</span><h3>Choose your style</h3></div><button className="icon-button subtle" onClick={() => setAppearanceOpen(false)} aria-label="Close appearance settings"><X size={16}/></button></div>
                <div className="appearance-setting-label">Display mode</div>
                <div className="mode-options"><button className={theme === 'light' ? 'mode-option selected' : 'mode-option'} onClick={() => setTheme('light')}><Sun size={16}/><span>Day</span></button><button className={theme === 'dark' ? 'mode-option selected' : 'mode-option'} onClick={() => setTheme('dark')}><Moon size={16}/><span>Night</span></button></div>
                <div className="appearance-setting-label accent-label">Accent colour</div>
                <div className="accent-swatches">{accentPresets.map((preset) => <button key={preset.value} className={`accent-swatch ${accentColor.toLowerCase() === preset.value.toLowerCase() ? 'selected' : ''}`} style={{ backgroundColor: preset.value }} onClick={() => setAccentColor(preset.value)} aria-label={`${preset.name} accent`} title={preset.name}><span/>{accentColor.toLowerCase() === preset.value.toLowerCase() && <Check size={13}/>}</button>)}</div>
                <label className="custom-accent-row"><span><strong>Custom colour</strong><small>Choose any colour</small></span><input type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} aria-label="Choose a custom accent colour"/></label>
                <p className="appearance-footnote">Your display and accent preferences are saved on this device.</p>
              </div>}
            </div>
            <div className="notification-wrap"><button className="topbar-icon" onClick={() => { setNotificationsOpen((open) => !open); setAppearanceOpen(false); setProfileMenuOpen(false); setMoreNavOpen(false); }} aria-label={`Notifications${unreadActivityCount ? `, ${unreadActivityCount} unread` : ''}`} aria-expanded={notificationsOpen}><Bell size={19}/>{unreadActivityCount > 0 && <i/>}</button>
              {notificationsOpen && <div className="notification-popover"><div className="notification-popover-head"><div><strong>Notifications</strong><small>{unreadActivityCount} unread · latest activity</small></div><button onClick={markAllActivityRead}>Mark all read</button></div><div className="notification-popover-list">{activityItems.slice(0,5).map((item) => <button key={item.id} className={`notification-item ${item.read ? 'is-read' : ''}`} onClick={() => { openActivityItem(item); setNotificationsOpen(false); }}><span className={`notification-item-icon category-${item.category.toLowerCase()}`}>{activityIcon(item.category)}</span><span><strong>{item.title}</strong><small>{formatActivityTime(item.createdAt)}</small></span><i/></button>)}</div><button className="notification-view-all" onClick={() => navigate('activity')}>View all activity <ArrowRight size={14}/></button></div>}
            </div>
            <div className="topbar-profile-wrap" onBlur={(event) => { const nextTarget = event.relatedTarget as Node | null; if (!nextTarget || !event.currentTarget.contains(nextTarget)) setProfileMenuOpen(false); }} onKeyDown={(event) => { if (event.key === 'Escape') setProfileMenuOpen(false); }}>
              <button className={`topbar-user ${profileMenuOpen ? 'is-open' : ''}`} onClick={() => { setProfileMenuOpen((open) => !open); setNotificationsOpen(false); setAppearanceOpen(false); setMoreNavOpen(false); }} aria-label="Open account menu" aria-haspopup="menu" aria-expanded={profileMenuOpen} title="Account menu"><Avatar initials={profile.initials} tone={profile.tone} size="sm" image={profile.avatarUrl}/><span className="topbar-user-name">Me</span><ChevronDown size={13}/></button>
              {profileMenuOpen && <div className="profile-menu-popover" role="menu" aria-label="Account menu">
                <div className="profile-menu-header"><Avatar initials={profile.initials} tone={profile.tone} size="md" image={profile.avatarUrl}/><div><strong>{profile.name}</strong><span>{profile.role}</span><small>{profile.company}</small></div></div>
                <div className="profile-menu-divider"/>
                <button role="menuitem" onClick={() => navigate('profile')}><UserRound size={16}/><span>View profile</span><ChevronRight size={14}/></button>
                <button role="menuitem" onClick={() => { setProfileDraft(profile); setProfileMenuOpen(false); setModal('profile'); }}><Pencil size={16}/><span>Edit profile</span><ChevronRight size={14}/></button>
                <button role="menuitem" onClick={() => navigate('settings')}><Settings size={16}/><span>Settings</span><ChevronRight size={14}/></button>
                <button role="menuitem" onClick={() => { setAdminWorkspaceTab('members'); navigate('admin'); }}><ClipboardCheck size={16}/><span>Admin console</span><ChevronRight size={14}/></button>
                <button role="menuitem" onClick={() => { setProfileMenuOpen(false); setAppearanceOpen(true); }}><Palette size={16}/><span>Appearance</span><ChevronRight size={14}/></button>
                <div className="profile-menu-divider"/><div className="profile-menu-section-label">LOCAL PROFILES</div>
                {localAccounts.map((account) => <button role="menuitem" key={account.id} className="profile-menu-account-item" onClick={() => switchLocalAccount(account.id)}><span className="profile-menu-account-avatar">{initialsFromName(account.profile.name)}</span><span>{account.profile.name}</span>{account.id === activeAccountId ? <Check size={14}/> : <ChevronRight size={14}/>}</button>)}
                <button role="menuitem" onClick={() => { setProfileMenuOpen(false); setAuthView('create'); setIsAuthenticated(false); }}><Plus size={16}/><span>Add local profile</span><ChevronRight size={14}/></button>
                <div className="profile-menu-divider"/><button role="menuitem" className="profile-menu-signout" onClick={signOutLocalAccount}><ArrowDownLeft size={16}/><span>Sign out</span><ChevronRight size={14}/></button>
              </div>}
            </div>
          </div>
        </header>
        <main className={`page-content page-${page}`}>
          {page === 'home' && renderHome()}
          {page === 'content' && renderContent()}
          {page === 'network' && renderNetwork()}
          {page === 'shared' && <SharedNetworkWorkspace />}
          {page === 'opportunities' && <B2BOpportunitiesWorkspace profile={profile} accountId={activeAccountId} onToast={showToast} initialQuery={search} onOpenSharedNetwork={() => navigate('shared')} />}
          {page === 'discover' && renderDiscover()}
          {page === 'nearby' && renderNearby()}
          {page === 'events' && renderEvents()}
          {page === 'organizer' && renderOrganizer()}
          {page === 'messages' && renderMessages()}
          {page === 'activity' && renderActivity()}
          {page === 'companies' && renderCompanies()}
          {page === 'promote' && renderPromote()}
          {page === 'profile' && renderProfile()}
          {page === 'saved' && renderSaved()}
          {page === 'settings' && renderSettings()}
          {page === 'admin' && renderAdmin()}
        </main>
      </div>
      {toast && <div className="toast"><CheckCircle2 size={17} /><span>{toast}</span><button onClick={() => setToast('')}><X size={15} /></button></div>}
      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="app-modal-title">
          <div className="modal-header"><div><div className="eyebrow">{modal === 'compose' ? 'SHARE WITH YOUR NETWORK' : modal === 'promote' ? 'ADVERTISING CAMPAIGN' : modal === 'profile' ? 'YOUR PROFESSIONAL IDENTITY' : modal === 'global-account' ? 'ONE NETWORK ACCOUNT' : modal === 'verification' ? 'PROFILE CREDIBILITY' : modal === 'help' ? 'NETWORK SUPPORT' : modal === 'comments' ? 'JOIN THE DISCUSSION' : (modal === 'event-create' || modal === 'event-edit') ? (modal === 'event-edit' ? 'EDIT EVENT' : 'CREATE AN EVENT') : modal === 'event-details' ? 'EVENT INFORMATION' : modal === 'event-ticket' ? 'TICKET REGISTRATION' : modal === 'new-message' ? 'START A CONVERSATION' : modal === 'person' ? 'PROFESSIONAL PROFILE' : modal.startsWith('company-') ? 'COMPANY & ORGANISATION' : modal === 'organizer-record' ? `EVENT ${organizerRecordKind.toUpperCase()}` : modal === 'organizer-profile' ? 'ORGANISER SETTINGS' : 'CONNECT WITH A PROFESSIONAL'}</div><h2 id="app-modal-title">{modal === 'compose' ? (postType === 'Article' ? 'Write an article' : (postType === 'Post' ? 'Create a post' : `Create a ${postType.toLowerCase()} post`)) : modal === 'promote' ? 'Create ad campaign' : modal === 'profile' ? 'Edit profile' : modal === 'global-account' ? (globalAccountMode === 'register' ? 'Make your profile global' : 'Sign in to your global profile') : modal === 'verification' ? 'Request verification' : modal === 'help' ? 'Help & support' : modal === 'comments' ? 'Comments' : (modal === 'event-create' || modal === 'event-edit') ? (modal === 'event-edit' ? 'Edit event listing' : 'Create event listing') : modal === 'event-details' ? (selectedEvent?.title || 'Event details') : modal === 'event-ticket' ? (selectedEvent?.priceType === 'Paid' ? 'Choose tickets' : 'Complete registration') : modal === 'new-message' ? 'New message' : modal === 'person' ? (selectedPerson?.name || 'Member profile') : modal === 'company-create' ? 'Create organisation page' : modal === 'company-edit' ? 'Edit organisation page' : modal === 'company-team' ? 'Add team member' : modal === 'company-verification' ? 'Request company verification' : modal === 'organizer-record' ? `Add ${organizerRecordKind}` : modal === 'organizer-profile' ? 'Organiser profile' : 'Send a connection request'}</h2></div><button className="icon-button" onClick={() => { if (modal === 'global-account') setPendingConnectionTarget(null); setModal(null); }} aria-label="Close dialog"><X size={19} /></button></div>
          {modal === 'compose' && <div className="compose-modal-body">
            <div className="compose-as"><Avatar initials={postAsCompanyId ? initialsFromName(companies.find((company) => company.id === postAsCompanyId)?.name || profile.name) : profile.initials} tone={profile.tone} size="md" image={postAsCompanyId ? undefined : profile.avatarUrl}/><div><strong>{postAsCompanyId ? (companies.find((company) => company.id === postAsCompanyId)?.name || profile.name) : profile.name}</strong><span>{postAsCompanyId ? 'Publishing as this organisation' : 'Posting to your network'}</span></div>
              <span className="visibility-pill"><Globe2 size={12} /> {postAudience === 'Public' ? 'Anyone' : postAudience}</span>
            </div>
            {postType === 'Article' && <label className="article-headline-field">Article headline<input autoFocus value={postTitle} onChange={(event) => setPostTitle(event.target.value)} placeholder="Write a clear, useful headline" maxLength={120}/></label>}
            <textarea autoFocus={postType !== 'Article'} value={postDraft} onChange={(event) => setPostDraft(event.target.value)} placeholder={postType === 'Photo' ? 'Add a caption for your photo...' : postType === 'Video' ? 'Add a caption for your video...' : postType === 'Article' ? 'Write your article. Share insights, practical lessons or a point of view...' : 'What would you like to share with your network?'} rows={postType === 'Article' ? 10 : 5} />
            {postAttachment && <div className="compose-attachment-preview"><div className="compose-attachment-thumb">{postAttachment.type.startsWith('video/') ? <video src={postAttachment.dataUrl} /> : <img src={postAttachment.dataUrl} alt="Selected upload"/>}</div><div className="compose-attachment-info"><strong>{postAttachment.name}</strong><small>{(postAttachment.size / 1024).toFixed(0)} KB · Local preview</small></div><button className="icon-button subtle" aria-label="Remove attachment" onClick={() => setPostAttachment(undefined)}><X size={16}/></button></div>}
            {showPostLink && <div className="compose-link-input"><LinkIcon size={16}/><input value={postLinkDraft} onChange={(event) => setPostLinkDraft(event.target.value)} placeholder="https://example.com" aria-label="Link URL"/><button className="icon-button subtle" aria-label="Remove link" onClick={() => { setPostLinkDraft(''); setShowPostLink(false); }}><X size={15}/></button></div>}
            <div className="compose-modal-tools">
              <label className="compose-tool-upload"><input type="file" accept={postType === 'Photo' ? 'image/*' : postType === 'Video' ? 'video/*' : 'image/*,video/*'} onChange={(event) => { handlePostMedia(event.target.files?.[0]); event.currentTarget.value = ''; }}/><ImageIcon size={17}/> Add media</label>
              <button onClick={() => setShowPostLink((value) => !value)}><LinkIcon size={17}/> {showPostLink ? 'Hide link' : 'Add link'}</button>
              <label className="compose-audience-tool"><Globe2 size={16}/><select value={postAudience} onChange={(event) => setPostAudience(event.target.value as PostAudience)} aria-label="Choose post audience"><option value="Public">Anyone</option><option value="Connections">Connections</option><option value="Only me">Only me</option></select></label>
            </div>
            <div className="compose-local-note">Media is attached to this browser prototype (maximum 1.5 MB per file). Cloud storage and cross-account audience enforcement will be connected with the backend.</div>
            <button className="button button-primary full-button" disabled={(!postDraft.trim() && !postAttachment && !postLinkDraft.trim()) || (postType === 'Article' && !postTitle.trim())} onClick={createPost}>{postType === 'Article' ? 'Publish article' : 'Publish post'} <ArrowUpRight size={16} /></button>
          </div>}
          {modal === 'global-account' && <div className="global-account-modal">
            <div className="global-account-intro"><Globe2 size={22}/><div><strong>One profile. The whole NETWORK.</strong><span>Use your existing email to connect this profile. The profile details below are what people will find in search.</span></div></div>
            <div className="global-account-preview"><Avatar initials={profile.initials} tone={profile.tone} size="lg" image={profile.avatarUrl}/><div><strong>{profile.name}</strong><span>{profile.role} · {profile.company}</span><small>{profile.location}</small></div></div>
            <label>Email address<input type="email" value={globalAccountEmail} onChange={(event) => setGlobalAccountEmail(event.target.value)} placeholder="you@company.com" autoComplete="email"/></label>
            <label>Password<input type="password" value={globalAccountPassword} onChange={(event) => setGlobalAccountPassword(event.target.value)} placeholder="At least 10 characters" autoComplete={globalAccountMode === 'register' ? 'new-password' : 'current-password'}/></label>
            <p className="global-account-privacy"><ShieldCheck size={14}/> Your profile is published using your existing NETWORK profile details. Your email and password are never shown in search results.</p>
            <div className="profile-edit-actions"><button className="button button-outline" onClick={() => { setPendingConnectionTarget(null); setModal(null); setGlobalAccountPassword(''); }}>Cancel</button><button className="button button-primary" disabled={globalAccountBusy} onClick={() => void linkCurrentProfileToGlobalNetwork()}>{globalAccountBusy ? 'Connecting…' : globalAccountMode === 'register' ? 'Make profile searchable' : 'Connect existing account'} <ArrowRight size={14}/></button></div>
            <div className="global-account-switch">{globalAccountMode === 'register' ? <>Already have a NETWORK account? <button onClick={() => setGlobalAccountMode('login')}>Sign in instead</button></> : <>New to NETWORK? <button onClick={() => setGlobalAccountMode('register')}>Create account</button></>}</div>
          </div>}
          {modal === 'profile' && <div className="profile-edit-form"><div className="profile-edit-intro"><Avatar initials={initialsFromName(profileDraft.name)} tone={profileDraft.tone} size="lg" image={profileDraft.avatarUrl}/><div><strong>Personal profile details</strong><span>Update how people see and discover you.</span></div></div><div className="profile-image-edit-row"><label className="profile-upload-control"><input type="file" accept="image/*" onChange={(e) => { handleProfileImageUpload(e.target.files?.[0], 'avatarUrl'); e.currentTarget.value = ''; }}/><Camera size={15}/> Upload profile photo</label><label className="profile-upload-control"><input type="file" accept="image/*" onChange={(e) => { handleProfileImageUpload(e.target.files?.[0], 'coverUrl'); e.currentTarget.value = ''; }}/><ImageIcon size={15}/> Upload cover image</label><small>Images are saved in this browser for the prototype (profile: 450 KB max; cover: 900 KB max).</small></div><div className="profile-cover-presets"><div className="profile-cover-presets-heading"><strong>Choose a professional cover</strong><span>Use a preset or upload your own image.</span></div><div className="profile-cover-preset-grid">{profileCoverPresets.map((preset) => <button key={preset.id} type="button" className={`profile-cover-preset ${!profileDraft.coverUrl && (profileDraft.coverTheme || 'aurora') === preset.id ? 'selected' : ''}`} style={{ background: preset.background }} onClick={() => setProfileDraft((current) => ({ ...current, coverUrl: undefined, coverTheme: preset.id }))}><span>{preset.name}</span>{!profileDraft.coverUrl && (profileDraft.coverTheme || 'aurora') === preset.id && <Check size={14}/>}</button>)}</div></div><div className="profile-edit-grid"><label>Full name<input value={profileDraft.name} onChange={(e) => setProfileDraft((v) => ({ ...v, name: e.target.value, initials: initialsFromName(e.target.value) }))} placeholder="Your name" /></label><label>Professional headline<input value={profileDraft.role} onChange={(e) => setProfileDraft((v) => ({ ...v, role: e.target.value }))} placeholder="e.g. Founder & CEO" /></label><label>Company / organisation<input value={profileDraft.company} onChange={(e) => setProfileDraft((v) => ({ ...v, company: e.target.value }))} placeholder="Company name" /></label><label>City and country<input value={profileDraft.location} onChange={(e) => setProfileDraft((v) => ({ ...v, location: e.target.value }))} placeholder="e.g. Dubai, UAE" /></label><label>Industry<input value={profileDraft.industry} onChange={(e) => setProfileDraft((v) => ({ ...v, industry: e.target.value }))} placeholder="e.g. Technology, Finance" /></label><label>Years of experience<input value={profileDraft.experience} onChange={(e) => setProfileDraft((v) => ({ ...v, experience: e.target.value }))} placeholder="e.g. 9+ years" /></label><label className="wide-field">About<textarea rows={4} value={profileDraft.about} onChange={(e) => setProfileDraft((v) => ({ ...v, about: e.target.value }))} placeholder="Tell people about your work and interests" /></label><label className="wide-field">Skills and expertise <small>Separate items with commas</small><input value={profileDraft.skills.join(', ')} onChange={(e) => setProfileDraft((v) => ({ ...v, skills: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }))} placeholder="Product strategy, sales, AI" /></label><label className="wide-field">Languages <small>Separate items with commas</small><input value={profileDraft.languages.join(', ')} onChange={(e) => setProfileDraft((v) => ({ ...v, languages: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }))} placeholder="English, Arabic, Hindi" /></label><label className="wide-field">Social / professional links <small>Separate URLs with commas</small><input value={profileDraft.socialLinks.join(', ')} onChange={(e) => setProfileDraft((v) => ({ ...v, socialLinks: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }))} placeholder="https://linkedin.com/in/..., https://x.com/..." /></label><label className="wide-field">What I offer <small>Separate items with commas</small><input value={profileDraft.offers.join(', ')} onChange={(e) => setProfileDraft((v) => ({ ...v, offers: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }))} placeholder="Expertise, services, introductions" /></label><label className="wide-field">What I'm looking for <small>Separate items with commas</small><input value={profileDraft.lookingFor.join(', ')} onChange={(e) => setProfileDraft((v) => ({ ...v, lookingFor: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }))} placeholder="Partners, clients, collaborators" /></label><label className="wide-field">Website or portfolio<input value={profileDraft.website} onChange={(e) => setProfileDraft((v) => ({ ...v, website: e.target.value }))} placeholder="https://example.com" /></label></div><div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={!profileDraft.name.trim()} onClick={() => { const next = { ...profileDraft, initials: initialsFromName(profileDraft.name) }; setProfile(next); setModal(null); if (hasSharedNetworkSession()) { void syncCurrentProfileToGlobalNetwork(next); } else showToast('Your profile has been updated on this device. Make it searchable everywhere from the profile page.'); }}>Save profile <Check size={15}/></button></div></div>}
          {modal === 'verification' && <div className="verification-modal-body">
            {verification.status === 'awaiting_code' ? <>
              <div className="verification-modal-intro"><MailCheck size={25}/><div><strong>Confirm work email ownership</strong><p>The domain checks passed. In the live product, a one-time code will be emailed to your work address. This prototype displays a test code locally.</p></div></div>
              <div className="verification-code-demo"><span>Local prototype test code</span><strong>{verification.demoCode || DEMO_VERIFICATION_CODE}</strong><small>No email has been sent. This code is visible only to demonstrate the flow.</small></div>
              <label>Enter email confirmation code<input inputMode="numeric" maxLength={6} value={verificationCodeDraft} onChange={(event) => setVerificationCodeDraft(event.target.value.replace(/\D/g,'').slice(0,6))} placeholder="6-digit code"/></label>
              <div className="verification-demo-note"><ShieldCheck size={15}/> Domain consistency and the local code check passed. This does not prove employment or ownership of the organisation.</div>
              <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Close</button><button className="button button-primary" disabled={verificationCodeDraft.length !== 6} onClick={completeDemoEmailVerification}>Complete demo check <Check size={15}/></button></div>
            </> : ['pending_review','needs_info','rejected','suspended','verified','auto_verified_demo'].includes(verification.status) ? <>
              <div className="verification-modal-intro"><ShieldCheck size={25}/><div><strong>{verification.status === 'verified' ? 'Administrator approved' : verification.status === 'auto_verified_demo' ? 'Automatic checks completed · Demo' : verification.status === 'needs_info' ? 'Additional information required' : verification.status === 'rejected' ? 'Request declined' : verification.status === 'suspended' ? 'Verification suspended' : 'Request sent for review'}</strong><p>Reference: {verification.reference || '—'} · {verification.category}</p></div></div>
              {verification.autoCheck && <div className="verification-check-results modal-check-results"><strong>Automated checks</strong><div className="verification-check-grid"><span className={verification.autoCheck.validEmail ? 'check-pass' : 'check-fail'}>{verification.autoCheck.validEmail ? '✓' : '×'} Email format</span><span className={verification.autoCheck.businessEmail ? 'check-pass' : 'check-fail'}>{verification.autoCheck.businessEmail ? '✓' : '×'} Business domain</span><span className={verification.autoCheck.validWebsite ? 'check-pass' : 'check-fail'}>{verification.autoCheck.validWebsite ? '✓' : '×'} Website format</span><span className={verification.autoCheck.domainMatch ? 'check-pass' : 'check-fail'}>{verification.autoCheck.domainMatch ? '✓' : '×'} Domain match</span></div></div>}
              <div className="verification-demo-note"><ShieldCheck size={15}/>{verification.reviewNote || 'This local prototype status is not a live credential.'}</div>
              {verification.status === 'needs_info' && <button className="button button-outline" onClick={() => { setVerificationDraft({ ...verification }); setVerification({ ...verification, status: 'not_requested' }); }}>Update details and resubmit</button>}{verification.status === 'rejected' && <button className="button button-outline" onClick={() => { setVerificationDraft({ ...defaultVerification, category: verification.category }); setVerification({ ...defaultVerification }); }}>Start a new request</button>}
              <div className="profile-edit-actions"><button className="button button-primary" onClick={() => setModal(null)}>Done</button></div>
            </> : <>
              <div className="verification-modal-intro"><ShieldCheck size={25}/><div><strong>Automated professional verification</strong><p>We run basic checks automatically. Matching a company email domain to a website is only a signal—not proof of employment. The live system will also confirm mailbox ownership and use trusted organisation evidence.</p></div></div>
              <label>Verification type<select value={verificationDraft.category} onChange={(e) => setVerificationDraft((v) => ({ ...v, category: e.target.value as VerificationCategory }))}><option>Professional affiliation</option><option>Company representative</option><option>Event organiser</option><option>Identity</option></select></label>
              <label>Organisation / company<input value={verificationDraft.organisation} onChange={(e) => setVerificationDraft((v) => ({ ...v, organisation: e.target.value }))} placeholder="Company or organisation name"/></label>
              <label>Professional email<input type="email" value={verificationDraft.workEmail} onChange={(e) => setVerificationDraft((v) => ({ ...v, workEmail: e.target.value }))} placeholder="name@company.com"/></label>
              <label>Company website<input type="url" value={verificationDraft.website} onChange={(e) => setVerificationDraft((v) => ({ ...v, website: e.target.value }))} placeholder="https://company.com"/></label>
              <label>Additional context<textarea rows={3} value={verificationDraft.notes} onChange={(e) => setVerificationDraft((v) => ({ ...v, notes: e.target.value }))} placeholder="Your role, public team page or other context"/></label>
              <div className="verification-demo-note"><ShieldCheck size={15}/> Automatic pre-checks: work-email format, free-email detection, website validity and domain consistency. Passing these checks starts a local test-code step; uncertain requests go to the admin queue. No real emails or third-party registries are contacted in this prototype.</div>
              <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={submitVerificationRequest}>Run automatic checks <ArrowRight size={15}/></button></div>
            </>}
          </div>}
          {(modal === 'company-create' || modal === 'company-edit') && <div className="company-form-body">
            <div className="company-form-intro"><Building2 size={22}/><div><strong>{modal === 'company-create' ? 'Create your organisation presence' : 'Keep your organisation details up to date'}</strong><span>Company pages help members discover your business, meet your team and follow your updates.</span></div></div>
            <div className="company-form-grid"><label>Organisation name *<input value={companyDraft.name} onChange={(e) => setCompanyDraft((v) => ({ ...v, name: e.target.value }))} placeholder="e.g. Acme Technologies"/></label><label>Tagline<input value={companyDraft.tagline} onChange={(e) => setCompanyDraft((v) => ({ ...v, tagline: e.target.value }))} placeholder="A short introduction"/></label><label>Industry *<select value={companyDraft.industry} onChange={(e) => setCompanyDraft((v) => ({ ...v, industry: e.target.value }))}>{['Technology','Artificial Intelligence','Financial Services','Venture Capital','Business Services','Marketing & Advertising','HealthTech','Education','Product & Design','Cybersecurity','Retail & E-commerce','Other'].map((option) => <option key={option}>{option}</option>)}</select></label><label>Organisation type<select value={companyDraft.companyType} onChange={(e) => setCompanyDraft((v) => ({ ...v, companyType: e.target.value }))}>{['Private company','Public company','Startup','Investment firm','Consultancy','Agency','Non-profit','Association','Studio','Other'].map((option) => <option key={option}>{option}</option>)}</select></label><label>Company size<select value={companyDraft.size} onChange={(e) => setCompanyDraft((v) => ({ ...v, size: e.target.value }))}>{['1–10 employees','11–50 employees','51–200 employees','201–500 employees','501–1,000 employees','1,001–5,000 employees','5,000+ employees','Solo / independent'].map((option) => <option key={option}>{option}</option>)}</select></label><label>Headquarters / city and country *<input value={companyDraft.headquarters} onChange={(e) => setCompanyDraft((v) => ({ ...v, headquarters: e.target.value }))} placeholder="e.g. Dubai, UAE"/></label><label>Website<input type="url" value={companyDraft.website} onChange={(e) => setCompanyDraft((v) => ({ ...v, website: e.target.value }))} placeholder="https://company.com"/></label><label>Public contact email<input type="email" value={companyDraft.contactEmail} onChange={(e) => setCompanyDraft((v) => ({ ...v, contactEmail: e.target.value }))} placeholder="hello@company.com"/></label><label>Year founded<input value={companyDraft.founded} onChange={(e) => setCompanyDraft((v) => ({ ...v, founded: e.target.value }))} placeholder="e.g. 2021"/></label><label>Logo image URL<input value={companyDraft.logoUrl} onChange={(e) => setCompanyDraft((v) => ({ ...v, logoUrl: e.target.value }))} placeholder="https://.../logo.png"/></label><label className="company-wide-field">Cover image URL<input value={companyDraft.coverUrl} onChange={(e) => setCompanyDraft((v) => ({ ...v, coverUrl: e.target.value }))} placeholder="https://.../cover.jpg"/></label><label className="company-wide-field">About the organisation *<textarea rows={4} value={companyDraft.about} onChange={(e) => setCompanyDraft((v) => ({ ...v, about: e.target.value }))} placeholder="What does your organisation do? Who does it serve?"/></label><label className="company-wide-field">Products, services and expertise<textarea rows={2} value={companyDraft.servicesText} onChange={(e) => setCompanyDraft((v) => ({ ...v, servicesText: e.target.value }))} placeholder="Separate items with commas: Consulting, SaaS, Cloud infrastructure"/></label></div>
            <div className="company-form-note"><ShieldCheck size={14}/> Creating a company page does not automatically verify the organisation. Verification is a separate review process.</div>
            <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={saveCompany}>{modal === 'company-create' ? 'Create organisation' : 'Save changes'} <Check size={15}/></button></div>
          </div>}
          {modal === 'company-team' && <div className="company-form-body"><div className="company-form-intro"><UserPlus size={22}/><div><strong>Add a person to the organisation team</strong><span>{sharedCompanyMode ? 'Existing platform accounts are added to the company team; unknown email addresses are stored as pending invitation records. No email is sent.' : 'This creates a local invitation record. No email is sent in this prototype.'}</span></div></div><div className="company-form-grid"><label>Full name *<input value={companyTeamDraft.name} onChange={(e) => setCompanyTeamDraft((v) => ({ ...v, name: e.target.value }))} placeholder="Team member name"/></label><label>Job title *<input value={companyTeamDraft.title} onChange={(e) => setCompanyTeamDraft((v) => ({ ...v, title: e.target.value }))} placeholder="e.g. Marketing Director"/></label><label>Work email *<input type="email" value={companyTeamDraft.email} onChange={(e) => setCompanyTeamDraft((v) => ({ ...v, email: e.target.value }))} placeholder="name@company.com"/></label><label>Organisation role<select value={companyTeamDraft.role} onChange={(e) => setCompanyTeamDraft((v) => ({ ...v, role: e.target.value as CompanyMember['role'] }))}><option>Member</option><option>Admin</option></select></label></div><div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={inviteCompanyTeamMember}>Add team member <UserPlus size={15}/></button></div></div>}
          {modal === 'company-verification' && <div className="company-form-body"><div className="company-form-intro"><ShieldCheck size={22}/><div><strong>Request organisation verification</strong><span>We compare the contact email with your public website as a basic signal. This does not prove legal registration or company ownership.</span></div></div><label>Company-domain email *<input type="email" value={companyVerificationDraft.email} onChange={(e) => setCompanyVerificationDraft((v) => ({ ...v, email: e.target.value }))} placeholder="you@company.com"/></label><label>Additional evidence or context<textarea rows={3} value={companyVerificationDraft.note} onChange={(e) => setCompanyVerificationDraft((v) => ({ ...v, note: e.target.value }))} placeholder="Company registry, public team page or other context"/></label><div className="company-form-note"><AlertTriangle size={14}/> The request will remain pending until an administrator independently reviews the supporting evidence. A domain match alone will never grant the verified badge.</div><div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={requestCompanyVerification}>Submit request <ArrowRight size={15}/></button></div></div>}
          {modal === 'help' && <div className="help-modal-body"><div className="help-intro"><CircleHelp size={30}/><div><strong>How can we help?</strong><span>Quick guidance for this networking app prototype.</span></div></div><div className="help-faq"><details open><summary>How do I update my professional profile?</summary><p>Open My profile from the sidebar and choose Edit profile. Your changes are saved in this browser.</p></details><details><summary>How do I change colours or day/night mode?</summary><p>Use the Colours and Day/Night controls in the top bar, or open Settings → Preferences.</p></details><details><summary>Are messages and connections stored online?</summary><p>Not yet. Each local demo identity has its own private workspace in this browser. Public demo posts, events and company records are shared within this browser only. Cross-device and real multi-user syncing require a hosted backend later.</p></details><details><summary>Can I make a real advertising payment?</summary><p>No. Campaign creation is currently a prototype flow. No payment is processed and no sponsored content is delivered.</p></details></div><button className="button button-primary full-button" onClick={() => setModal(null)}>Got it</button></div>}
          {modal === 'comments' && selectedPost && <div className="comments-modal-body"><div className="comments-post-context"><strong>{selectedPost.author}</strong><p>{selectedPost.content}</p></div><div className="comments-list">{(commentsByPost[selectedPost.id] || []).length ? commentsByPost[selectedPost.id].map((comment) => <div className="comment-item" key={comment.id}><Avatar initials={comment.initials} tone={comment.tone} size="sm"/><div><div className="comment-author-line"><strong>{comment.author}</strong><span>{comment.time}</span></div><p>{comment.text}</p></div></div>) : <div className="comments-empty"><MessageCircle size={24}/><strong>Start the conversation</strong><span>No demo comments have been added here yet.</span></div>}</div><div className="comment-composer"><Avatar initials={profile.initials} tone={profile.tone} size="sm" image={profile.avatarUrl}/><input value={commentsDraft} onChange={(event) => setCommentsDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addComment(); }} placeholder="Write a thoughtful comment..."/><button className="button button-primary button-small" disabled={!commentsDraft.trim()} onClick={addComment}>Post</button></div></div>}
          {(modal === 'event-create' || modal === 'event-edit') && <div className="event-create-form">
            <p className="form-helper">Publish a separate event listing. Add the key details people need before deciding to attend.</p>
            <div className="event-form-section-title"><CalendarDays size={15}/> Event information</div>
            <label>Event title *<input value={eventForm.title} onChange={(e) => setEventForm((v) => ({ ...v, title: e.target.value }))} placeholder="e.g. Global AI & Business Networking Summit"/></label>
            <label>Event description *<textarea rows={4} value={eventForm.description} onChange={(e) => setEventForm((v) => ({ ...v, description: e.target.value }))} placeholder="Explain what the event is about, who should attend and what participants will gain."/></label>
            <div className="event-form-grid"><label>Category *<select value={eventForm.category} onChange={(e) => setEventForm((v) => ({ ...v, category: e.target.value }))}><option>Business Networking</option><option>Technology</option><option>AI & Data</option><option>FinTech</option><option>Cybersecurity</option><option>Entrepreneurship</option><option>Investment</option><option>Marketing</option><option>Product & Design</option><option>HealthTech</option><option>Education</option><option>Other</option></select></label><label>Event format *<select value={eventForm.format} onChange={(e) => setEventForm((v) => ({ ...v, format: e.target.value as EventItem['format'] }))}><option>In person</option><option>Online</option><option>Hybrid</option></select></label></div>
            <div className="event-form-section-title"><CalendarDays size={15}/> Date and time</div>
            <div className="event-form-grid"><label>Start date *<input type="date" value={eventForm.startDate} onChange={(e) => setEventForm((v) => ({ ...v, startDate: e.target.value, endDate: v.endDate && v.endDate < e.target.value ? e.target.value : v.endDate }))}/></label><label>End date *<input type="date" min={eventForm.startDate || undefined} value={eventForm.endDate} onChange={(e) => setEventForm((v) => ({ ...v, endDate: e.target.value }))}/></label></div>
            <div className="event-form-grid"><label>Start time<input type="time" value={eventForm.startTime} onChange={(e) => setEventForm((v) => ({ ...v, startTime: e.target.value }))}/></label><label>End time<input type="time" value={eventForm.endTime} onChange={(e) => setEventForm((v) => ({ ...v, endTime: e.target.value }))}/></label></div>
            <div className="event-form-section-title"><MapPin size={15}/> Venue and organiser</div>
            {eventForm.format !== 'Online' && <label>Venue / location *<input value={eventForm.location} onChange={(e) => setEventForm((v) => ({ ...v, location: e.target.value }))} placeholder="Venue, city and country"/></label>}
            {eventForm.format === 'Online' && <div className="event-online-note"><Globe2 size={15}/> This event will be listed as Online.</div>}
            {eventForm.format !== 'In person' && <label>Online event link<input type="url" value={eventForm.eventUrl} onChange={(e) => setEventForm((v) => ({ ...v, eventUrl: e.target.value }))} placeholder="https://meeting-link.example"/></label>}
            <div className="event-form-grid"><label>Organiser / host *<input value={eventForm.host} onChange={(e) => setEventForm((v) => ({ ...v, host: e.target.value }))} placeholder="Organisation or host name"/></label><label>Maximum attendees<input type="number" min="1" value={eventForm.capacity} onChange={(e) => setEventForm((v) => ({ ...v, capacity: e.target.value }))} placeholder="No limit"/></label></div>
            <label>Registration link<input type="url" value={eventForm.registrationUrl} onChange={(e) => setEventForm((v) => ({ ...v, registrationUrl: e.target.value }))} placeholder="https://registration.example (optional)"/></label>
            <div className="event-form-section-title"><Users size={15}/> Audience and access</div>
            <div className="event-form-grid"><label>Who can discover this event?<select value={eventForm.audience} onChange={(e) => setEventForm((v) => ({ ...v, audience: e.target.value as EventFormData['audience'] }))}><option value="Public">Public — anyone can discover</option><option value="Connections">Connections only</option><option value="Invite only">Invite only</option></select></label><label>Ticket type<select value={eventForm.priceType} onChange={(e) => setEventForm((v) => ({ ...v, priceType: e.target.value as EventFormData['priceType'] }))}><option value="Free">Free</option><option value="Paid">Paid</option></select></label></div>
            {eventForm.priceType === 'Paid' && <div className="event-ticket-tier-editor"><div className="event-ticket-tier-editor-head"><div><strong>Ticket categories</strong><small>Add General, VIP, Early Bird or other ticket types.</small></div><button type="button" className="button button-outline button-small" onClick={addEventTicketTier}><Plus size={13}/> Add ticket type</button></div>{eventTicketTierDrafts.map((tier) => <div className="event-ticket-tier-row" key={tier.id}><label>Ticket name<input value={tier.name} onChange={(e) => updateEventTicketTierDraft(tier.id,{name:e.target.value})} placeholder="General Admission"/></label><label>Price<input type="number" min="0.01" step="0.01" value={tier.price} onChange={(e) => updateEventTicketTierDraft(tier.id,{price:e.target.value})} placeholder="100"/></label><label>Currency<select value={tier.currency} onChange={(e) => updateEventTicketTierDraft(tier.id,{currency:e.target.value})}>{['USD','AED','SAR','INR','EUR','GBP','SGD'].map((currency) => <option key={currency}>{currency}</option>)}</select></label><label>Quantity limit<input type="number" min="1" value={tier.quantityLimit} onChange={(e) => updateEventTicketTierDraft(tier.id,{quantityLimit:e.target.value})} placeholder="Unlimited"/></label><button type="button" className="icon-button subtle" onClick={() => removeEventTicketTierDraft(tier.id)} disabled={eventTicketTierDrafts.length === 1} aria-label="Remove ticket type"><Trash2 size={15}/></button></div>)}</div>}
            <div className="event-form-footnote">This prototype saves the event listing in this browser. Public events appear in the discovery list; connections-only and invite-only visibility are recorded for the backend permissions milestone.</div>
            <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={createEvent}>{modal === 'event-edit' ? 'Save event changes' : 'Publish event listing'} <CalendarDays size={15}/></button></div>
          </div>}
          {modal === 'event-details' && selectedEvent && <div className="event-details-modal"><div className={`event-art ${selectedEvent.image}`}><span className="event-category">{selectedEvent.category}</span><div className="event-date-badge"><strong>{selectedEvent.day}</strong><span>{selectedEvent.month}</span></div><div className="event-art-label">{selectedEvent.format.toUpperCase()}</div></div><div className="event-details-meta"><span><CalendarDays size={15}/>{selectedEvent.date}{selectedEvent.endDate && selectedEvent.endDate !== selectedEvent.startDate ? ` – ${new Date(`${selectedEvent.endDate}T12:00:00`).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}` : ''}</span><span><MapPin size={15}/>{selectedEvent.location}</span><span><Building2 size={15}/>{selectedEvent.host}</span><span><Users size={15}/>{selectedEvent.attendees} attending{selectedEvent.capacity ? ` · capacity ${selectedEvent.capacity}` : ''}</span><span><Globe2 size={15}/>{selectedEvent.audience || 'Public'} event</span><span><CalendarDays size={15}/>{selectedEvent.startTime || '—'} – {selectedEvent.endTime || '—'}</span></div>{selectedEvent.description && <p className="event-full-description">{selectedEvent.description}</p>}<div className="event-ticket-options-preview"><strong>{selectedEvent.priceType === 'Paid' ? 'Available tickets' : 'Registration'}</strong>{getTicketTiersForEvent(selectedEvent).map((tier) => <div key={tier.id}><span>{tier.name}</span><b>{tier.price > 0 ? new Intl.NumberFormat(undefined,{style:'currency',currency:tier.currency,maximumFractionDigits:2}).format(tier.price) : 'Free'}</b></div>)}</div>{selectedEvent.eventUrl && <a className="event-resource-link" href={selectedEvent.eventUrl} target="_blank" rel="noreferrer"><Globe2 size={14}/> Join online event <ArrowUpRight size={14}/></a>}{selectedEvent.registrationUrl && <a className="event-resource-link" href={selectedEvent.registrationUrl} target="_blank" rel="noreferrer"><CalendarDays size={14}/> External registration page <ArrowUpRight size={14}/></a>}<p className="event-prototype-note">{sharedEventMode && sharedEventIds.includes(selectedEvent.id) ? 'Registrations are saved to the shared event register and appear in the organiser workspace. Paid ticket amounts remain pending until a payment provider is connected.' : 'Registration records are stored in this browser demonstration. Paid checkout is simulated; no money is charged.'}</p><button className={`button ${joinedEvents.includes(selectedEvent.id) ? 'button-secondary' : 'button-primary'} full-button`} onClick={() => toggleJoin(selectedEvent.id)}>{joinedEvents.includes(selectedEvent.id) ? 'View my registration' : selectedEvent.priceType === 'Paid' ? 'Choose ticket & register' : 'Register for free'} <ArrowRight size={15}/></button></div>}
          {modal === 'event-ticket' && selectedEvent && <div className="event-ticket-modal">{selectedEventRegistrationId ? (() => { const registration = eventRegistrations.find((item) => item.id === selectedEventRegistrationId); if (!registration) return <div className="event-online-note">Registration not found.</div>; return <><div className="event-ticket-confirmation"><CheckCircle2 size={28}/><div><strong>{registration.status === 'Cancelled' ? 'Registration cancelled' : 'You are registered'}</strong><span>{selectedEvent.title}</span></div></div><div className="event-ticket-confirmation-card"><div><small>Ticket</small><strong>{registration.ticketType} × {registration.quantity}</strong></div><div><small>Attendee</small><strong>{registration.name}</strong></div><div><small>Email</small><strong>{registration.email}</strong></div><div><small>Confirmation code</small><strong>{registration.confirmationCode}</strong></div><div><small>Payment status</small><strong>{registration.paymentStatus}</strong></div><div><small>Recorded total</small><strong>{new Intl.NumberFormat(undefined,{style:'currency',currency:registration.currency,maximumFractionDigits:2}).format(registration.totalAmount)}</strong></div></div>{registration.status !== 'Cancelled' && <button className="button button-outline danger-text full-button" onClick={() => cancelEventRegistration(registration.id)}>Cancel registration</button>}<p className="event-prototype-note">{sharedEventMode && sharedEventIds.includes(selectedEvent.id) ? 'This registration is saved in the shared event database. Payment status is shown above; QR ticket validation and payment confirmation require the production integrations.' : 'This is a local demonstration ticket record. No payment has been charged and this is not a scannable production ticket.'}</p></>})() : <><div className="event-ticket-heading"><span className="eyebrow">EVENT REGISTRATION</span><h3>{selectedEvent.title}</h3><p>{selectedEvent.date} · {selectedEvent.location}</p></div><div className="event-ticket-form-grid"><label>Ticket type<select value={eventRegistrationDraft.ticketTierId} onChange={(e) => setEventRegistrationDraft((current) => ({...current,ticketTierId:e.target.value}))}>{getTicketTiersForEvent(selectedEvent).map((tier) => <option key={tier.id} value={tier.id}>{tier.name} · {tier.price > 0 ? `${tier.currency} ${tier.price.toFixed(2)}` : 'Free'}</option>)}</select></label><label>Quantity<input type="number" min="1" max="20" value={eventRegistrationDraft.quantity} onChange={(e) => setEventRegistrationDraft((current) => ({...current,quantity:e.target.value}))}/></label><label>Attendee name *<input value={eventRegistrationDraft.name} onChange={(e) => setEventRegistrationDraft((current) => ({...current,name:e.target.value}))} placeholder="Full name"/></label><label>Email address *<input type="email" value={eventRegistrationDraft.email} onChange={(e) => setEventRegistrationDraft((current) => ({...current,email:e.target.value}))} placeholder="name@company.com"/></label><label className="wide-field">Company / organisation<input value={eventRegistrationDraft.company} onChange={(e) => setEventRegistrationDraft((current) => ({...current,company:e.target.value}))} placeholder="Company name"/></label></div>{(() => { const selectedTier = getTicketTiersForEvent(selectedEvent).find((tier) => tier.id === eventRegistrationDraft.ticketTierId) || getTicketTiersForEvent(selectedEvent)[0]; const qty = Math.max(1,Number(eventRegistrationDraft.quantity) || 1); const total = selectedTier ? selectedTier.price * qty : 0; return <div className="event-ticket-total"><span>Order total</span><strong>{selectedTier && total > 0 ? new Intl.NumberFormat(undefined,{style:'currency',currency:selectedTier.currency,maximumFractionDigits:2}).format(total) : 'Free'}</strong></div>; })()}{(() => { const selectedTier = getTicketTiersForEvent(selectedEvent).find((tier) => tier.id === eventRegistrationDraft.ticketTierId) || getTicketTiersForEvent(selectedEvent)[0]; const isSharedEvent = sharedEventMode && sharedEventIds.includes(selectedEvent.id); return selectedTier && selectedTier.price > 0 ? (isSharedEvent ? <p className="event-prototype-note">A shared ticket registration will be created. The payment status will remain pending until a payment provider confirms the transaction; no money is collected here.</p> : <label className="event-ticket-demo-consent"><input type="checkbox" checked={ticketCheckoutAcknowledged} onChange={(e) => setTicketCheckoutAcknowledged(e.target.checked)}/><span>I understand this is a demonstration checkout. No real payment will be collected.</span></label>) : <p className="event-prototype-note">{isSharedEvent ? 'Free registration will be saved to the shared organiser attendee register.' : 'Free registration will create a local attendee record for this event.'}</p>; })()}<div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal('event-details')}>Back</button><button className="button button-primary" onClick={submitEventRegistration}>{selectedEvent.priceType === 'Paid' ? (sharedEventMode && sharedEventIds.includes(selectedEvent.id) ? 'Register and reserve ticket' : 'Confirm demo ticket order') : 'Complete registration'} <ArrowRight size={15}/></button></div></>}</div>}
          {modal === 'organizer-profile' && <div className="organizer-form-body">
            <div className="organizer-form-note"><Building2 size={16}/> This is your local organiser identity for managing event listings in this prototype.</div>
            <label>Organiser / organisation name *<input value={organizerProfileDraft.name} onChange={(e) => setOrganizerProfileDraft((current) => ({ ...current, name: e.target.value }))} placeholder="Organisation name"/></label>
            <label>Contact email<input type="email" value={organizerProfileDraft.email} onChange={(e) => setOrganizerProfileDraft((current) => ({ ...current, email: e.target.value }))} placeholder="events@organisation.com"/></label>
            <label>Website<input value={organizerProfileDraft.website} onChange={(e) => setOrganizerProfileDraft((current) => ({ ...current, website: e.target.value }))} placeholder="https://example.com"/></label>
            <label>About the organiser<textarea rows={3} value={organizerProfileDraft.about} onChange={(e) => setOrganizerProfileDraft((current) => ({ ...current, about: e.target.value }))} placeholder="Tell attendees about your organisation"/></label>
            <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={() => saveOrganizerProfile(organizerProfileDraft)}>Save organiser profile</button></div>
          </div>}
          {modal === 'organizer-record' && <div className="organizer-form-body">
            <div className="organizer-form-note"><CalendarDays size={16}/> Adding this {organizerRecordKind} to <strong>{selectedManagedEvent?.title || 'your event'}</strong>. Changes are saved in this browser prototype.</div>
            {organizerRecordKind === 'speaker' && <><label>Speaker name *<input value={organizerRecordDraft.name} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, name: e.target.value }))} placeholder="Full name"/></label><div className="company-form-grid"><label>Title / role *<input value={organizerRecordDraft.title} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, title: e.target.value }))} placeholder="e.g. Chief Technology Officer"/></label><label>Organisation<input value={organizerRecordDraft.organisation} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, organisation: e.target.value }))} placeholder="Company name"/></label></div><label>Session / topic<input value={organizerRecordDraft.session} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, session: e.target.value }))} placeholder="Session title or topic"/></label><label>Contact email<input type="email" value={organizerRecordDraft.email} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, email: e.target.value }))} placeholder="speaker@example.com"/></label></>}
            {organizerRecordKind === 'exhibitor' && <><label>Exhibitor company *<input value={organizerRecordDraft.name} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, name: e.target.value }))} placeholder="Company name"/></label><div className="company-form-grid"><label>Exhibitor category *<input value={organizerRecordDraft.category} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, category: e.target.value }))} placeholder="e.g. AI platform"/></label><label>Booth / stand<input value={organizerRecordDraft.booth} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, booth: e.target.value }))} placeholder="e.g. B12"/></label></div><div className="company-form-grid"><label>Contact person<input value={organizerRecordDraft.contact} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, contact: e.target.value }))} placeholder="Full name"/></label><label>Contact email<input type="email" value={organizerRecordDraft.email} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, email: e.target.value }))} placeholder="contact@example.com"/></label></div><label>Website<input value={organizerRecordDraft.website} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, website: e.target.value }))} placeholder="https://company.com"/></label></>}
            {organizerRecordKind === 'sponsor' && <><label>Sponsor organisation *<input value={organizerRecordDraft.name} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, name: e.target.value }))} placeholder="Company name"/></label><div className="company-form-grid"><label>Package / tier *<select value={organizerRecordDraft.tier} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, tier: e.target.value }))}><option>Presenting Partner</option><option>Headline Partner</option><option>Category Partner</option><option>Community Partner</option><option>Media Partner</option><option>Exhibitor</option><option>Other</option></select></label><label>Proposed value (USD)<input type="number" min="0" value={organizerRecordDraft.amount} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, amount: e.target.value }))} placeholder="0"/></label></div><div className="company-form-grid"><label>Contact person<input value={organizerRecordDraft.contact} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, contact: e.target.value }))} placeholder="Full name"/></label><label>Contact email<input type="email" value={organizerRecordDraft.email} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, email: e.target.value }))} placeholder="partner@example.com"/></label></div></>}
            {organizerRecordKind === 'announcement' && <><label>Announcement title *<input value={organizerRecordDraft.title} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, title: e.target.value }))} placeholder="e.g. Registration desk update"/></label><label>Message *<textarea rows={4} value={organizerRecordDraft.message} onChange={(e) => setOrganizerRecordDraft((v) => ({ ...v, message: e.target.value }))} placeholder="Write an update for your event community"/></label></>}
            <div className="profile-edit-actions"><button className="button button-outline" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={saveOrganizerRecord}>Save {organizerRecordKind}</button></div>
          </div>}
          {modal === 'new-message' && <div className="new-message-modal"><div className="discover-search"><Search size={16}/><input autoFocus value={newMessageSearch} onChange={(e) => setNewMessageSearch(e.target.value)} placeholder="Find a professional to message"/></div><div className="new-message-people">{people.filter((person) => `${person.name} ${person.role} ${person.company} ${person.location}`.toLowerCase().includes(newMessageSearch.toLowerCase())).map((person) => <button key={person.id} className="new-message-person" onClick={() => startConversation(person)}><Avatar initials={person.initials} tone={person.tone} size="md"/><span><strong>{person.name}</strong><small>{person.role} · {person.location}</small></span><MessageCircle size={16}/></button>)}</div></div>}
          {modal === 'person' && selectedPerson && <div className="person-profile-modal"><div className="person-profile-head"><Avatar initials={selectedPerson.initials} tone={selectedPerson.tone} size="xl"/><div><h3>{selectedPerson.name} {selectedPerson.verified && <ShieldCheck size={16}/>}</h3><p>{selectedPerson.role} at {selectedPerson.company}</p><span><MapPin size={13}/> {selectedPerson.location}</span></div></div><div className="person-profile-tags"><span>{selectedPerson.industry}</span>{selectedSharedMemberId ? <span>Shared network profile</span> : <span>{selectedPerson.mutual} mutual connections</span>}</div><div className="person-profile-purpose"><Sparkles size={15}/>{selectedPerson.purpose}</div><div className="person-profile-actions">{selectedSharedMemberId ? <><button className="button button-outline" onClick={() => { setModal(null); showToast('Open Messages to start a conversation with this member.'); navigate('messages'); }}><MessageCircle size={15}/> Message</button><button className="button button-primary" onClick={() => void toggleConnect(selectedSharedMemberId)}><UserPlus size={15}/> {connectionStateFor(selectedSharedMemberId) === 'connected' ? 'Connected' : connectionStateFor(selectedSharedMemberId) === 'requested' ? 'Requested · Withdraw' : connectionStateFor(selectedSharedMemberId) === 'incoming' ? 'Review request' : 'Connect'}</button></> : <><button className="button button-outline" onClick={() => { setModal(null); openMessageForPerson(selectedPerson.id); }}><MessageCircle size={15}/> Message</button><button className="button button-primary" onClick={() => { const state = connectionStateFor(selectedPerson.id); if (state === 'incoming') { setNetworkTab('received'); navigate('network'); } else if (state !== 'connected') toggleConnect(selectedPerson.id); setModal(null); }} disabled={connectionStateFor(selectedPerson.id) === 'connected'}><UserPlus size={15}/> {connectionStateFor(selectedPerson.id) === 'connected' ? 'Connected' : connectionStateFor(selectedPerson.id) === 'requested' ? 'Withdraw request' : connectionStateFor(selectedPerson.id) === 'incoming' ? 'Review request' : 'Connect'}</button></>}</div></div>}
          {modal === 'promote' && <div className="campaign-wizard-body">
            <div className="campaign-wizard-progress"><div className={`campaign-step ${campaignWizardStep >= 1 ? 'complete' : ''}`}><span>1</span><strong>Content</strong></div><i className={campaignWizardStep >= 2 ? 'filled' : ''}/><div className={`campaign-step ${campaignWizardStep >= 2 ? 'complete' : ''}`}><span>2</span><strong>Audience</strong></div><i className={campaignWizardStep >= 3 ? 'filled' : ''}/><div className={`campaign-step ${campaignWizardStep >= 3 ? 'complete' : ''}`}><span>3</span><strong>Budget & review</strong></div></div>
            {campaignWizardStep === 1 && <div className="campaign-wizard-step-content">
              <div className="campaign-wizard-intro"><strong>Choose what you want to promote</strong><span>Select a public post from your personal profile or an organisation page you manage.</span></div>
              <label className="campaign-field-label">Content to promote<select value={selectedPost?.id || ''} onChange={(event) => { const chosen = posts.find((post) => post.id === event.target.value) || null; setSelectedPost(chosen); if (chosen && !campaignNameDraft) setCampaignNameDraft(`Promote: ${(chosen.title || chosen.content).slice(0,48)}`); }}><option value="">Choose a post</option>{posts.filter(canPromotePost).map((post) => <option key={post.id} value={post.id}>{post.author} · {(post.title || post.content).slice(0,65)}</option>)}</select></label>
              {selectedPost ? <div className="selected-post-preview campaign-selected-content"><div className="selected-post-label">SELECTED CONTENT · {selectedPost.contentType || 'POST'}</div>{selectedPost.title && <strong className="campaign-selected-title">{selectedPost.title}</strong>}<div className="selected-post-content">{selectedPost.content}</div><div className="selected-post-author"><Avatar initials={selectedPost.initials} tone={selectedPost.tone} size="xs"/> {selectedPost.author} · {selectedPost.company}</div>{selectedPost.audience === 'Connections' && <span className="campaign-inline-warning">This post is limited to connections. Change its audience to Public before promoting.</span>}</div> : <div className="campaign-empty campaign-empty-inline"><Newspaper size={22}/><strong>No eligible content selected</strong><span>Publish a public post first, or choose another post.</span><button className="button button-outline button-small" onClick={() => { setModal(null); navigate('home'); }}>Go to your feed</button></div>}
              <label className="campaign-field-label">Campaign name<input value={campaignNameDraft} onChange={(event) => setCampaignNameDraft(event.target.value)} maxLength={80} placeholder="e.g. AI product launch — UAE professionals"/></label>
              <div className="campaign-field-label">Campaign objective</div><div className="objective-options">{['Awareness','Engagement','Leads'].map((objective) => <button type="button" key={objective} className={`objective-option ${campaignObjective === objective ? 'objective-selected' : ''}`} onClick={() => setCampaignObjective(objective)}>{objective === 'Awareness' ? <Eye size={17}/> : objective === 'Engagement' ? <Heart size={17}/> : <Target size={17}/>}<span>{objective}</span>{campaignObjective === objective && <CheckCircle2 size={15}/>}</button>)}</div>
            </div>}
            {campaignWizardStep === 2 && <div className="campaign-wizard-step-content">
              <div className="campaign-wizard-intro"><strong>Define your audience</strong><span>Choose broad professional criteria. Campaigns do not expose member lists to advertisers.</span></div>
              <div className="campaign-form-grid"><label className="campaign-field-label">Audience segment<select value={campaignAudience} onChange={(event) => setCampaignAudience(event.target.value)}><option>Technology professionals</option><option>Founders and entrepreneurs</option><option>Business decision-makers</option><option>Event attendees</option><option>Marketing professionals</option><option>Investors and finance professionals</option><option>Consultants and independent experts</option><option>All professionals</option></select></label><label className="campaign-field-label">Location<select value={campaignLocation} onChange={(event) => setCampaignLocation(event.target.value)}><option>United Arab Emirates</option><option>Saudi Arabia</option><option>India</option><option>Singapore</option><option>United Kingdom</option><option>United States</option><option>Qatar</option><option>Bahrain</option><option>Global — supported markets</option></select></label><label className="campaign-field-label">Industry<select value={campaignIndustry} onChange={(event) => setCampaignIndustry(event.target.value)}><option>Technology</option><option>Financial Services</option><option>Healthcare</option><option>Marketing & Advertising</option><option>Business Services</option><option>Education</option><option>Manufacturing</option><option>All industries</option></select></label><label className="campaign-field-label">Professional role<select value={campaignRole} onChange={(event) => setCampaignRole(event.target.value)}><option>All professional roles</option><option>Founder / Owner</option><option>Executive / C-suite</option><option>Director / Head</option><option>Manager</option><option>Specialist / Individual contributor</option><option>Investor</option><option>Consultant</option></select></label><label className="campaign-field-label">Content language<select value={campaignLanguage} onChange={(event) => setCampaignLanguage(event.target.value)}><option>Any language</option><option>English</option><option>Arabic</option><option>Hindi</option><option>French</option><option>Spanish</option></select></label></div>
              <div className="campaign-placement-heading"><div><strong>Advertising placements</strong><span>Select where the campaign can appear.</span></div><span>{campaignPlacements.length} selected</span></div>
              <div className="campaign-placement-grid">{([{name:'Professional feed',desc:'Main home feed for relevant members',icon:House},{name:'Industry feed',desc:'Topic and industry content feeds',icon:Building2},{name:'Event communities',desc:'Only events whose organisers authorise sponsored inventory',icon:CalendarDays},{name:'Company discovery',desc:'Relevant company discovery areas',icon:Users}] as Array<{name:CampaignPlacement;desc:string;icon:typeof House}>).map((placement) => { const Icon = placement.icon; const checked = campaignPlacements.includes(placement.name); return <button type="button" key={placement.name} className={`campaign-placement-option ${checked ? 'selected' : ''}`} onClick={() => toggleCampaignPlacement(placement.name)}><span className="campaign-placement-check">{checked ? <Check size={13}/> : null}</span><Icon size={18}/><strong>{placement.name}</strong><small>{placement.desc}</small></button>; })}</div>
              <div className="campaign-privacy-note"><ShieldCheck size={15}/><span>Targeting is based on member-provided professional information and permitted platform signals. Private messages, personal notes and private contact lists are never ad-targeting inputs.</span></div>
            </div>}
            {campaignWizardStep === 3 && <div className="campaign-wizard-step-content">
              <div className="campaign-wizard-intro"><strong>Set your budget and schedule</strong><span>You control the planned campaign budget and run dates. Nothing is charged in this prototype.</span></div>
              <div className="campaign-budget-card"><div><span>Total campaign budget</span><strong>${campaignBudget.toFixed(2)}</strong><small>${(campaignBudget / campaignDays).toFixed(2)} planned per day</small></div><input aria-label="Total campaign budget" type="range" min="10" max="1000" step="5" value={campaignBudget} onChange={(event) => setCampaignBudget(Number(event.target.value))}/><div className="campaign-budget-scale"><span>$10</span><span>$1,000</span></div></div>
              <div className="campaign-form-grid"><label className="campaign-field-label">Start date<input type="date" min={toLocalDateInput()} value={campaignStartDate} onChange={(event) => setCampaignStartDate(event.target.value)}/></label><label className="campaign-field-label">Duration<select value={campaignDays} onChange={(event) => setCampaignDays(Number(event.target.value))}><option value={3}>3 days</option><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label><label className="campaign-field-label">Call to action<select value={campaignCallToAction} onChange={(event) => setCampaignCallToAction(event.target.value)}><option>Learn more</option><option>Register</option><option>Contact us</option><option>Visit website</option><option>Read more</option></select></label><label className="campaign-field-label">Destination URL{campaignObjective === 'Leads' ? ' *' : ' (optional)'}<input type="url" value={campaignDestinationUrl} onChange={(event) => setCampaignDestinationUrl(event.target.value)} placeholder="https://yourwebsite.com"/></label></div>
              <div className="campaign-review-summary"><div className="campaign-review-heading"><strong>Campaign summary</strong><span>Review before submitting</span></div><div className="campaign-review-row"><span>Campaign</span><strong>{campaignNameDraft || 'Untitled campaign'}</strong></div><div className="campaign-review-row"><span>Content</span><strong>{selectedPost?.author || 'No post selected'}</strong></div><div className="campaign-review-row"><span>Audience</span><strong>{campaignAudience} · {campaignLocation}</strong></div><div className="campaign-review-row"><span>Placements</span><strong>{campaignPlacements.join(', ') || 'None selected'}</strong></div><div className="campaign-review-row"><span>Schedule</span><strong>{campaignStartDate} to {getCampaignEndDate(campaignStartDate, campaignDays)}</strong></div><div className="campaign-review-total"><span>Planned budget</span><strong>${campaignBudget.toFixed(2)} USD</strong></div></div>
              <div className="demo-notice"><ShieldCheck size={15}/> This is a local campaign workflow. Submission creates a review record only. No card details are collected, no payment is processed and no advertisement is delivered.</div>
            </div>}
            <div className="campaign-wizard-footer"><button className="button button-outline" onClick={() => campaignWizardStep === 1 ? setModal(null) : setCampaignWizardStep((step) => (step - 1) as 1 | 2 | 3)}>{campaignWizardStep === 1 ? 'Cancel' : 'Back'}</button><div>{campaignWizardStep === 3 && <button className="button button-outline" onClick={() => createCampaignRecord('Draft')}>Save draft</button>}{campaignWizardStep < 3 ? <button className="button button-primary" onClick={() => { if (campaignWizardStep === 1 && (!selectedPost || !campaignNameDraft.trim())) { showToast('Choose a public post and enter a campaign name.'); return; } if (campaignWizardStep === 1 && selectedPost?.audience === 'Connections') { showToast('This post is connection-only. Change its audience to Public before promoting.'); return; } if (campaignWizardStep === 2 && campaignPlacements.length === 0) { showToast('Select at least one placement.'); return; } setCampaignWizardStep((step) => (step + 1) as 2 | 3); }}>Continue <ArrowRight size={15}/></button> : <button className="button button-primary" onClick={submitCampaign}>Submit for review <ArrowUpRight size={15}/></button>}</div></div>
          </div>}
        </div>
      </div>}
    </div>
  );
}

export default App;
