export type Person = {
  id: string;
  name: string;
  role: string;
  company: string;
  location: string;
  industry: string;
  initials: string;
  tone: string;
  mutual: number;
  purpose: string;
  verified?: boolean;
};

export type Post = {
  id: string;
  author: string;
  role: string;
  company: string;
  initials: string;
  tone: string;
  time: string;
  content: string;
  tags: string[];
  likes: number;
  comments: number;
  shares: number;
  sponsored?: boolean;
  attachment?: { name: string; type: string; dataUrl: string; size: number };
  linkUrl?: string;
  audience?: 'Public' | 'Connections' | 'Only me';
  contentType?: 'Post' | 'Article' | 'Photo' | 'Video';
  title?: string;
  views?: number;
};

export type EventItem = {
  id: string;
  title: string;
  category: string;
  date: string;
  day: string;
  month: string;
  location: string;
  attendees: number;
  image: string;
  host: string;
  format: 'In person' | 'Online' | 'Hybrid';
  description?: string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  audience?: 'Public' | 'Connections' | 'Invite only';
  eventUrl?: string;
  registrationUrl?: string;
  capacity?: number;
  priceType?: 'Free' | 'Paid';
  ticketPrice?: number;
  createdBy?: string;
};

export const currentUser = {
  name: 'Ramiiz Raza',
  role: 'Founder & Product Builder',
  company: 'Independent',
  location: 'Patna, India',
  initials: 'RR',
  tone: 'mint',
};

export const people: Person[] = [
  {
    id: 'p1', name: 'Ayesha Rahman', role: 'Founder & CEO', company: 'Northstar Ventures',
    location: 'Dubai, UAE', industry: 'Venture Capital', initials: 'AR', tone: 'peach', mutual: 18,
    purpose: 'Open to startup partnerships', verified: true,
  },
  {
    id: 'p2', name: 'Daniel Kim', role: 'VP, Partnerships', company: 'Cloudline Systems',
    location: 'Singapore', industry: 'Technology', initials: 'DK', tone: 'blue', mutual: 12,
    purpose: 'Looking for regional partners', verified: true,
  },
  {
    id: 'p3', name: 'Mariam Al-Farsi', role: 'Managing Director', company: 'Mosaic Advisory',
    location: 'Riyadh, Saudi Arabia', industry: 'Business Services', initials: 'MA', tone: 'lavender', mutual: 9,
    purpose: 'Available for introductions', verified: true,
  },
  {
    id: 'p4', name: 'Oliver Grant', role: 'Product Director', company: 'Fieldwork Labs',
    location: 'London, UK', industry: 'Product & Design', initials: 'OG', tone: 'sand', mutual: 7,
    purpose: 'Interested in product communities',
  },
  {
    id: 'p5', name: 'Nadia Hassan', role: 'Founder', company: 'BridgePoint Advisory',
    location: 'Abu Dhabi, UAE', industry: 'Business Services', initials: 'NH', tone: 'rose', mutual: 6,
    purpose: 'Looking for cross-border collaborators', verified: true,
  },
  {
    id: 'p6', name: 'Arjun Mehta', role: 'Investment Associate', company: 'Horizon Capital',
    location: 'Mumbai, India', industry: 'Venture Capital', initials: 'AM', tone: 'amber', mutual: 11,
    purpose: 'Open to meeting early-stage founders', verified: true,
  },
  {
    id: 'p7', name: 'Sofia Martins', role: 'Community Lead', company: 'ScaleUp Network',
    location: 'Lisbon, Portugal', industry: 'Entrepreneurship', initials: 'SM', tone: 'cyan', mutual: 4,
    purpose: 'Building international founder communities',
  },
  {
    id: 'p8', name: 'Omar Al-Khatib', role: 'Director of Partnerships', company: 'Nexa Digital',
    location: 'Doha, Qatar', industry: 'Technology', initials: 'OK', tone: 'violet', mutual: 8,
    purpose: 'Interested in technology partnerships', verified: true,
  },
  // Local sample profiles used only to demonstrate Nearby discovery in the frontend.
  {
    id: 'p9', name: 'Aditi Sinha', role: 'Founder', company: 'LoomCircle',
    location: 'Patna, India', industry: 'Entrepreneurship', initials: 'AS', tone: 'rose', mutual: 3,
    purpose: 'Open to coffee chats and founder introductions',
  },
  {
    id: 'p10', name: 'Vihaan Kapoor', role: 'Product Manager', company: 'BridgeLabs',
    location: 'Patna, India', industry: 'Technology', initials: 'VK', tone: 'blue', mutual: 5,
    purpose: 'Looking for product and technology collaborations', verified: true,
  },
  {
    id: 'p11', name: 'Sana Qureshi', role: 'Community Manager', company: 'Founders Forum',
    location: 'Patna, India', industry: 'Business Services', initials: 'SQ', tone: 'lavender', mutual: 2,
    purpose: 'Open to knowledge sharing and networking',
  },
  {
    id: 'p12', name: 'Kabir Anand', role: 'Independent Designer', company: 'Northstar Studio',
    location: 'Patna, India', industry: 'Product & Design', initials: 'KA', tone: 'sand', mutual: 4,
    purpose: 'Interested in creative collaborations',
  },
  {
    id: 'p13', name: 'Riya Verma', role: 'Marketing Lead', company: 'SignalWorks',
    location: 'Patna, India', industry: 'Marketing', initials: 'RV', tone: 'cyan', mutual: 1,
    purpose: 'Available for mentorship and marketing discussions',
  },
];

export const initialPosts: Post[] = [
  {
    id: 'post1', author: 'Ayesha Rahman', role: 'Founder & CEO', company: 'Northstar Ventures',
    initials: 'AR', tone: 'peach', time: '38 min ago',
    content: 'The best business introductions are not always the ones with the biggest names. They are the ones where both people have a clear reason to meet, a little context, and a useful next step. What makes an introduction valuable for you?',
    tags: ['#BusinessNetworking', '#Startups'], likes: 84, comments: 16, shares: 9, contentType: 'Post', views: 1240,
  },
  {
    id: 'post2', author: 'Daniel Kim', role: 'VP, Partnerships', company: 'Cloudline Systems',
    initials: 'DK', tone: 'blue', time: '2 hours ago',
    content: 'We are mapping potential technology ecosystem partners across Southeast Asia and the GCC for Q1. Particularly interested in conversations around cloud infrastructure, data platforms and enterprise AI.',
    tags: ['#Cloud', '#EnterpriseAI', '#Partnerships'], likes: 42, comments: 8, shares: 5, contentType: 'Article', title: 'Building stronger technology partnerships across regions', views: 860,
  },
  {
    id: 'post3', author: 'Mariam Al-Farsi', role: 'Managing Director', company: 'Mosaic Advisory',
    initials: 'MA', tone: 'lavender', time: 'Yesterday',
    content: 'A useful reminder for anyone attending a conference: decide who you would like to meet before you arrive. A thoughtful message sent in advance can make the event much more productive.',
    tags: ['#Events', '#ProfessionalGrowth'], likes: 126, comments: 21, shares: 14, contentType: 'Post', views: 2430,
  },
];

export const events: EventItem[] = [
  {
    id: 'e1', title: 'Future of Business & Technology', category: 'Technology', date: '18 February 2027',
    day: '18', month: 'FEB', location: 'Dubai, UAE', attendees: 248, image: 'event-tech', host: 'Global Tech Forum', format: 'In person',
  },
  {
    id: 'e2', title: 'Founders & Investors Connect', category: 'Entrepreneurship', date: '24 February 2027',
    day: '24', month: 'FEB', location: 'Riyadh, Saudi Arabia', attendees: 96, image: 'event-founders', host: 'Founders Circle', format: 'Hybrid',
  },
  {
    id: 'e3', title: 'Product Leaders Roundtable', category: 'Product & Design', date: '3 March 2027',
    day: '03', month: 'MAR', location: 'Online', attendees: 74, image: 'event-product', host: 'Product Assembly', format: 'Online',
  },
];

export const conversations = [
  { id: 'c1', name: 'Ayesha Rahman', initials: 'AR', tone: 'peach', preview: 'That sounds useful. Let’s find a time next week.', time: '10:42 AM', unread: 2, online: true },
  { id: 'c2', name: 'Daniel Kim', initials: 'DK', tone: 'blue', preview: 'I can share the partner brief with you.', time: 'Yesterday', unread: 0, online: true },
  { id: 'c3', name: 'Mariam Al-Farsi', initials: 'MA', tone: 'lavender', preview: 'Great meeting you at the session!', time: 'Tue', unread: 0, online: false },
];

export const initialCampaigns = [
  { id: 'camp1', name: 'Technology services introduction', objective: 'Awareness', status: 'Draft', spend: '$0.00', budget: '$75.00' },
];
