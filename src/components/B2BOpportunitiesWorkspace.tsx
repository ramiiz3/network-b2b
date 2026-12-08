import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2,
  Check, CheckCircle2, Clock3, Coins, FileText,
  Handshake, MapPin, Package, Plus, Search, Send, ShieldCheck,
  ShoppingCart, SlidersHorizontal, Store, Target, Users, X,
  MessagesSquare, ClipboardList, CalendarClock, Scale,
} from 'lucide-react';
import { networkApi } from '../services/networkApi';
import { hasSharedNetworkSession, loadSharedB2BWorkspace, sharedBusinessRequest, type SharedBusinessProfile } from '../services/businessApi';
import { canTransitionPurchaseOrder, purchaseOrderTransitionNote, type PurchaseOrderStatus } from '../domain/businessTransactions';

type OpportunityKind = 'Investment' | 'Procurement / RFQ' | 'Supplier offer' | 'Services' | 'Partnership';
type OpportunityStatus = 'Open' | 'In discussion' | 'Shortlisted' | 'Closed';
type ResponseStatus = 'New' | 'Shortlisted' | 'Declined' | 'Accepted';
type NegotiationMessage = {
  id: string;
  accountId: string;
  name: string;
  company: string;
  side: 'Buyer' | 'Supplier';
  body: string;
  createdAt: string;
  kind?: 'message' | 'meeting-request';
  meetingAt?: string;
  meetingStatus?: 'Requested' | 'Accepted' | 'Declined';
};
type PurchaseOrderEvent = {
  id: string;
  status: PurchaseOrderStatus;
  actorAccountId: string;
  actorName: string;
  note: string;
  createdAt: string;
};
type PurchaseOrder = {
  id: string;
  number: string;
  type: 'Purchase Order' | 'Service Order';
  status: PurchaseOrderStatus;
  buyerAccountId: string;
  buyerName: string;
  buyerCompany: string;
  supplierAccountId: string;
  supplierName: string;
  supplierCompany: string;
  title: string;
  quantity: number;
  unit: string;
  amount: number;
  currency: string;
  deliveryDate: string;
  deliveryLocation: string;
  terms: string;
  createdAt: string;
  updatedAt: string;
  events: PurchaseOrderEvent[];
};
type OpportunityResponse = {
  id: string;
  accountId: string;
  name: string;
  company: string;
  email: string;
  proposal: string;
  price?: number;
  currency?: string;
  quantity?: string;
  leadTime?: string;
  createdAt: string;
  status: ResponseStatus;
  negotiation?: NegotiationMessage[];
  purchaseOrder?: PurchaseOrder;
};
type Opportunity = {
  id: string;
  kind: OpportunityKind;
  title: string;
  description: string;
  category: string;
  company: string;
  ownerName: string;
  ownerRole: string;
  ownerAccountId: string;
  location: string;
  targetMarket: string;
  currency: string;
  budgetMin?: number;
  budgetMax?: number;
  amountSeeking?: number;
  fundingStage?: string;
  quantity?: number;
  unit?: string;
  minOrderQuantity?: number;
  deliveryDate?: string;
  deadline: string;
  tags: string[];
  status: OpportunityStatus;
  createdAt: string;
  responses: OpportunityResponse[];
  responseCount?: number;
};

type Props = {
  profile: { name: string; role: string; company: string; location: string; industry?: string };
  accountId: string;
  onToast: (message: string) => void;
  initialQuery?: string;
  onOpenSharedNetwork?: () => void;
};

const STORAGE_KEY = 'network-b2b-opportunities-v1';
const kindOptions: OpportunityKind[] = ['Investment', 'Procurement / RFQ', 'Supplier offer', 'Services', 'Partnership'];
const currencies = ['USD', 'AED', 'SAR', 'INR', 'EUR', 'GBP', 'SGD'];
const categories = ['Technology', 'Manufacturing', 'Healthcare', 'Food & Agriculture', 'Construction', 'Logistics', 'Retail & E-commerce', 'Financial Services', 'Marketing & Business Services', 'Energy', 'Education', 'Other'];
const seedOpportunities: Opportunity[] = [
  {
    id: 'b2b-seed-investment', kind: 'Investment', title: 'Seed investment opportunity — AI supply-chain platform',
    description: 'B2B SaaS company helping distributors and manufacturers improve demand planning, stock visibility and procurement workflows. We are opening a seed round to expand across GCC and Southeast Asia. Investors with enterprise software or supply-chain experience are especially relevant.',
    category: 'Technology', company: 'Meridian Systems', ownerName: 'Nadia Rahman', ownerRole: 'Co-founder & CEO', ownerAccountId: 'demo-meridian', location: 'Dubai, UAE', targetMarket: 'UAE, Saudi Arabia, Singapore', currency: 'USD', amountSeeking: 1500000, fundingStage: 'Seed', deadline: '2027-03-31', tags: ['B2B SaaS', 'AI', 'Supply chain'], status: 'Open', createdAt: '2026-12-05T09:30:00.000Z', responses: [],
  },
  {
    id: 'b2b-seed-rfq', kind: 'Procurement / RFQ', title: 'RFQ: 5,000 smart energy meters for commercial installations',
    description: 'Seeking manufacturer or authorised distributor for smart three-phase energy meters. Suppliers should provide technical datasheets, certifications applicable to the destination market, warranty terms and a quotation with shipping options.',
    category: 'Energy', company: 'Gulf Facilities Group', ownerName: 'Omar Khalid', ownerRole: 'Procurement Director', ownerAccountId: 'demo-gulf', location: 'Riyadh, Saudi Arabia', targetMarket: 'Saudi Arabia', currency: 'SAR', budgetMin: 420000, budgetMax: 560000, quantity: 5000, unit: 'units', minOrderQuantity: 500, deliveryDate: '2027-02-15', deadline: '2026-12-29', tags: ['RFQ', 'Smart meters', 'Bulk order'], status: 'Open', createdAt: '2026-12-06T07:10:00.000Z', responses: [],
  },
  {
    id: 'b2b-seed-supplier', kind: 'Supplier offer', title: 'Certified food-grade packaging manufacturer seeking GCC buyers',
    description: 'We manufacture recyclable food-grade containers, trays and flexible packaging for FMCG and food-service businesses. Monthly production capacity is available for new regional buyers. Private-label production can be discussed.',
    category: 'Manufacturing', company: 'PackRight Industries', ownerName: 'Arjun Mehta', ownerRole: 'International Sales Manager', ownerAccountId: 'demo-packright', location: 'Ahmedabad, India', targetMarket: 'UAE, Saudi Arabia, Oman, Qatar', currency: 'USD', minOrderQuantity: 10000, quantity: 250000, unit: 'units per month', deadline: '2027-01-31', tags: ['Manufacturer', 'Packaging', 'Wholesale'], status: 'Open', createdAt: '2026-12-04T13:00:00.000Z', responses: [],
  },
  {
    id: 'b2b-seed-service', kind: 'Services', title: 'Seeking ERP implementation partner for a 3-country rollout',
    description: 'Mid-market distribution group looking for an experienced ERP implementation partner to scope finance, inventory, purchasing and warehouse workflows across three operating markets. Please include relevant case studies, delivery team location and indicative implementation approach.',
    category: 'Technology', company: 'Atlas Distribution', ownerName: 'Daniel Kim', ownerRole: 'Chief Operating Officer', ownerAccountId: 'demo-atlas', location: 'Singapore', targetMarket: 'Singapore, Malaysia, UAE', currency: 'USD', budgetMin: 45000, budgetMax: 80000, deadline: '2027-01-20', tags: ['ERP', 'Implementation', 'Distribution'], status: 'Open', createdAt: '2026-12-03T10:00:00.000Z', responses: [],
  },
  {
    id: 'b2b-seed-partner', kind: 'Partnership', title: 'Regional distribution partner wanted for industrial IoT products',
    description: 'Industrial technology company expanding into the Middle East. Looking for established distributors with relationships in manufacturing, utilities or industrial automation. Partner should be able to support presales, local customer relationships and after-sales coordination.',
    category: 'Technology', company: 'FieldGrid Technologies', ownerName: 'Mariam Al-Farsi', ownerRole: 'VP, Regional Partnerships', ownerAccountId: 'demo-fieldgrid', location: 'London, UK', targetMarket: 'UAE, Saudi Arabia, Bahrain', currency: 'USD', deadline: '2027-02-28', tags: ['Distribution', 'Channel partner', 'Industrial IoT'], status: 'Open', createdAt: '2026-12-02T08:15:00.000Z', responses: [],
  },
];

function readOpportunities(): Opportunity[] {
  const result = networkApi.storage.readPublicArray<Opportunity>(STORAGE_KEY, []);
  if (result.length) return result.map((item) => ({
    ...item,
    responses: (Array.isArray(item.responses) ? item.responses : []).map((response) => ({
      ...response,
      negotiation: Array.isArray(response.negotiation) ? response.negotiation : [],
    })),
  }));
  networkApi.storage.writePublic(STORAGE_KEY, seedOpportunities);
  return seedOpportunities;
}

function money(value: number | undefined, currency: string): string {
  if (value === undefined || value === null || Number.isNaN(value)) return 'Budget not specified';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}

function formatDate(value: string): string {
  if (!value) return 'Flexible';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function deadlinePassed(value: string): boolean {
  if (!value) return false;
  const deadline = new Date(`${value}T23:59:59`);
  return !Number.isNaN(deadline.getTime()) && deadline.getTime() < Date.now();
}

function opportunityIcon(kind: OpportunityKind) {
  if (kind === 'Investment') return <Coins size={18}/>;
  if (kind === 'Procurement / RFQ') return <ShoppingCart size={18}/>;
  if (kind === 'Supplier offer') return <Package size={18}/>;
  if (kind === 'Services') return <BriefcaseBusiness size={18}/>;
  return <Handshake size={18}/>;
}

function budgetLabel(item: Opportunity): string {
  if (item.kind === 'Investment' && item.amountSeeking) return `Seeking ${money(item.amountSeeking, item.currency)}`;
  if (item.budgetMin || item.budgetMax) return `${money(item.budgetMin, item.currency)} – ${money(item.budgetMax, item.currency)}`;
  if (item.quantity) return `${item.quantity.toLocaleString()} ${item.unit || 'units'}`;
  return 'Open to proposals';
}

const blankForm = {
  kind: 'Procurement / RFQ' as OpportunityKind,
  title: '', description: '', category: 'Technology', company: '', location: '', targetMarket: '', currency: 'USD',
  budgetMin: '', budgetMax: '', amountSeeking: '', fundingStage: 'Seed', quantity: '', unit: 'units',
  minOrderQuantity: '', deliveryDate: '', deadline: '', tags: '',
};

export function B2BOpportunitiesWorkspace({ profile, accountId, onToast, initialQuery = '', onOpenSharedNetwork }: Props) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>(readOpportunities);
  const [sharedMode, setSharedMode] = useState(false);
  const [sharedLoading, setSharedLoading] = useState(false);
  const [sharedError, setSharedError] = useState('');
  const [sharedUserId, setSharedUserId] = useState('');
  const [sharedProfile, setSharedProfile] = useState<SharedBusinessProfile | null>(null);
  const activeAccountId = sharedMode && sharedUserId ? sharedUserId : accountId;
  const currentProfile = sharedMode && sharedProfile ? { name: sharedProfile.name, role: sharedProfile.headline, company: sharedProfile.company, location: sharedProfile.location, industry: sharedProfile.industry } : profile;
  const refreshSharedWorkspace = async () => {
    const workspace = await loadSharedB2BWorkspace<Opportunity>();
    setSharedUserId(workspace.userId);
    setSharedProfile(workspace.profile);
    setOpportunities(workspace.opportunities.map((item) => ({ ...item, responses: Array.isArray(item.responses) ? item.responses : [] })));
    setSelected((current) => current ? workspace.opportunities.find((item) => item.id === current.id) || null : null);
    setSharedMode(true);
    setSharedError('');
    return workspace;
  };
  const [activeTab, setActiveTab] = useState<'All' | OpportunityKind | 'My listings' | 'My responses' | 'Transactions'>('All');
  const [query, setQuery] = useState(initialQuery);
  const [industryFilter, setIndustryFilter] = useState('All categories');
  const [marketFilter, setMarketFilter] = useState('All markets');
  const [sort, setSort] = useState<'Newest' | 'Deadline soon' | 'Most responses'>('Newest');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [showResponse, setShowResponse] = useState(false);
  const [responseDraft, setResponseDraft] = useState({ proposal: '', price: '', currency: 'USD', quantity: '', leadTime: '', email: '' });
  const [showFilters, setShowFilters] = useState(false);
  const [transactionView, setTransactionView] = useState<'pipeline' | 'orders'>('pipeline');
  const [activeNegotiationResponseId, setActiveNegotiationResponseId] = useState<string | null>(null);
  const [negotiationDrafts, setNegotiationDrafts] = useState<Record<string, string>>({});
  const [meetingDrafts, setMeetingDrafts] = useState<Record<string, string>>({});
  const [orderTarget, setOrderTarget] = useState<{ opportunityId: string; responseId: string } | null>(null);
  const [orderDraft, setOrderDraft] = useState({ quantity: '', amount: '', currency: 'USD', deliveryDate: '', deliveryLocation: '', terms: 'Delivery, inspection and payment terms to be confirmed by both parties before fulfilment.' });

  useEffect(() => { if (!sharedMode) networkApi.storage.writePublic(STORAGE_KEY, opportunities); }, [opportunities, sharedMode]);
  useEffect(() => {
    if (!hasSharedNetworkSession()) return;
    let alive = true;
    setSharedLoading(true);
    loadSharedB2BWorkspace<Opportunity>()
      .then((workspace) => {
        if (!alive) return;
        setSharedUserId(workspace.userId);
        setSharedProfile(workspace.profile);
        setOpportunities(workspace.opportunities.map((item) => ({ ...item, responses: Array.isArray(item.responses) ? item.responses : [] })));
        setSharedMode(true);
        setSharedError('');
      })
      .catch((error) => { if (alive) setSharedError(error instanceof Error ? error.message : 'Shared B2B service is unavailable.'); })
      .finally(() => { if (alive) setSharedLoading(false); });
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (initialQuery) setQuery(initialQuery); }, [initialQuery]);
  useEffect(() => {
    const handler = () => { if (!sharedMode) setOpportunities(readOpportunities()); };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, [sharedMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = activeTab === 'Transactions' ? [] : opportunities.filter((item) => item.status !== 'Closed' || item.ownerAccountId === activeAccountId);
    if (activeTab === 'My listings') list = list.filter((item) => item.ownerAccountId === activeAccountId);
    else if (activeTab === 'My responses') list = list.filter((item) => item.responses.some((response) => response.accountId === activeAccountId));
    else if (activeTab !== 'All') list = list.filter((item) => item.kind === activeTab);
    if (industryFilter !== 'All categories') list = list.filter((item) => item.category === industryFilter);
    if (marketFilter !== 'All markets') list = list.filter((item) => `${item.targetMarket} ${item.location}`.toLowerCase().includes(marketFilter.toLowerCase()));
    if (q) list = list.filter((item) => `${item.title} ${item.description} ${item.company} ${item.ownerName} ${item.category} ${item.location} ${item.targetMarket} ${item.tags.join(' ')}`.toLowerCase().includes(q));
    if (sort === 'Deadline soon') list = [...list].sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    else if (sort === 'Most responses') list = [...list].sort((a, b) => (b.responseCount ?? b.responses.length) - (a.responseCount ?? a.responses.length));
    else list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list;
  }, [opportunities, activeTab, query, industryFilter, marketFilter, sort, activeAccountId]);

  const transactionRows = useMemo(() => opportunities.flatMap((item) => item.responses
    .filter((response) => item.ownerAccountId === activeAccountId || response.accountId === activeAccountId)
    .map((response) => ({ item, response }))), [opportunities, activeAccountId]);
  const purchaseOrders = useMemo(() => transactionRows
    .filter(({ response }) => Boolean(response.purchaseOrder))
    .map(({ item, response }) => ({ item, response, order: response.purchaseOrder as PurchaseOrder })), [transactionRows]);

  const metrics = useMemo(() => ({
    open: opportunities.filter((item) => item.status === 'Open').length,
    investment: opportunities.filter((item) => item.kind === 'Investment' && item.status !== 'Closed').length,
    procurement: opportunities.filter((item) => item.kind === 'Procurement / RFQ' && item.status !== 'Closed').length,
    deals: transactionRows.filter(({ response }) => response.status === 'Accepted' || response.status === 'Shortlisted' || (response.negotiation?.length || 0) > 0).length,
    orders: purchaseOrders.length,
  }), [opportunities, activeAccountId, transactionRows, purchaseOrders]);

  const createOpportunity = async () => {
    if (!form.title.trim() || form.title.trim().length < 8 || !form.description.trim() || !form.company.trim() || !form.location.trim() || !form.targetMarket.trim()) {
      onToast('Add a clear title, company, location, target market and description.');
      return;
    }
    if (form.kind === 'Investment' && (!form.amountSeeking || !Number.isFinite(Number(form.amountSeeking)) || Number(form.amountSeeking) <= 0)) { onToast('Enter the funding amount you are seeking.'); return; }
    if (form.kind === 'Procurement / RFQ' && (!form.quantity || !Number.isInteger(Number(form.quantity)) || Number(form.quantity) <= 0 || !form.deadline)) { onToast('Enter a positive whole-number quantity and response deadline.'); return; }
    if (form.deadline && deadlinePassed(form.deadline)) { onToast('The response deadline must be today or later.'); return; }
    if (form.deliveryDate && deadlinePassed(form.deliveryDate)) { onToast('The required delivery date must be today or later.'); return; }
    if ((form.budgetMin && (!Number.isFinite(Number(form.budgetMin)) || Number(form.budgetMin) < 0)) || (form.budgetMax && (!Number.isFinite(Number(form.budgetMax)) || Number(form.budgetMax) < 0))) { onToast('Budget values must be valid non-negative amounts.'); return; }
    if (form.quantity && (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) <= 0)) { onToast('Quantity must be a positive whole number.'); return; }
    if (form.minOrderQuantity && (!Number.isInteger(Number(form.minOrderQuantity)) || Number(form.minOrderQuantity) <= 0)) { onToast('Minimum order quantity must be a positive whole number.'); return; }
    if (form.budgetMin && form.budgetMax && Number(form.budgetMax) < Number(form.budgetMin)) { onToast('Maximum budget must be greater than or equal to minimum budget.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest('/v1/b2b/opportunities', { method: 'POST', body: {
          kind: form.kind, title: form.title.trim(), description: form.description.trim(), category: form.category,
          company: form.company.trim(), location: form.location.trim(), targetMarket: form.targetMarket.trim(), currency: form.currency,
          budgetMin: form.budgetMin ? Number(form.budgetMin) : null, budgetMax: form.budgetMax ? Number(form.budgetMax) : null,
          amountSeeking: form.amountSeeking ? Number(form.amountSeeking) : null, fundingStage: form.fundingStage,
          quantity: form.quantity ? Number(form.quantity) : null, unit: form.unit,
          minOrderQuantity: form.minOrderQuantity ? Number(form.minOrderQuantity) : null,
          deliveryDate: form.deliveryDate || null, deadline: form.deadline || null,
          tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
        } });
        await refreshSharedWorkspace();
        setActiveTab('My listings'); setShowCreate(false); setForm(blankForm);
        onToast('Your opportunity is published to the shared business network.');
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not publish the opportunity.'); }
      return;
    }
    const item: Opportunity = {
      id: `b2b-${crypto.randomUUID()}`, kind: form.kind, title: form.title.trim(), description: form.description.trim(), category: form.category,
      company: form.company.trim(), ownerName: currentProfile.name, ownerRole: currentProfile.role, ownerAccountId: activeAccountId,
      location: form.location.trim(), targetMarket: form.targetMarket.trim(), currency: form.currency,
      ...(form.budgetMin ? { budgetMin: Number(form.budgetMin) } : {}), ...(form.budgetMax ? { budgetMax: Number(form.budgetMax) } : {}),
      ...(form.amountSeeking ? { amountSeeking: Number(form.amountSeeking) } : {}), ...(form.kind === 'Investment' ? { fundingStage: form.fundingStage } : {}),
      ...(form.quantity ? { quantity: Number(form.quantity) } : {}), ...(form.unit ? { unit: form.unit } : {}),
      ...(form.minOrderQuantity ? { minOrderQuantity: Number(form.minOrderQuantity) } : {}), ...(form.deliveryDate ? { deliveryDate: form.deliveryDate } : {}),
      deadline: form.deadline, tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8), status: 'Open', createdAt: new Date().toISOString(), responses: [],
    };
    setOpportunities((current) => [item, ...current]);
    setActiveTab('My listings'); setShowCreate(false); setForm(blankForm);
    onToast('Your B2B opportunity is now listed in this local network.');
  };

  const submitResponse = async () => {
    if (!selected || !responseDraft.proposal.trim()) { onToast('Add a message explaining your interest or proposal.'); return; }
    if (selected.ownerAccountId === activeAccountId) { onToast('You cannot respond to your own listing.'); return; }
    if (selected.status === 'Closed' || deadlinePassed(selected.deadline)) { onToast('This opportunity is no longer accepting responses.'); return; }
    if (responseDraft.email.trim() && !/^\S+@\S+\.\S+$/.test(responseDraft.email.trim())) { onToast('Enter a valid business email address.'); return; }
    if (responseDraft.price && (!Number.isFinite(Number(responseDraft.price)) || Number(responseDraft.price) <= 0)) { onToast('Enter a valid positive quoted amount.'); return; }
    if (selected.responses.some((response) => response.accountId === activeAccountId)) { onToast('You have already responded to this opportunity.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/opportunities/${selected.id}/responses`, { method: 'POST', body: {
          proposal: responseDraft.proposal.trim(), price: responseDraft.price ? Number(responseDraft.price) : null,
          currency: responseDraft.currency, quantity: responseDraft.quantity, leadTime: responseDraft.leadTime,
          email: responseDraft.email.trim(),
        } });
        await refreshSharedWorkspace();
        setShowResponse(false); setResponseDraft({ proposal: '', price: '', currency: 'USD', quantity: '', leadTime: '', email: '' });
        onToast('Your response has been shared with the listing owner.');
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not submit your response.'); }
      return;
    }
    const response: OpportunityResponse = {
      id: `response-${crypto.randomUUID()}`, accountId: activeAccountId, name: currentProfile.name, company: currentProfile.company, email: responseDraft.email.trim(),
      proposal: responseDraft.proposal.trim(), ...(responseDraft.price ? { price: Number(responseDraft.price), currency: responseDraft.currency } : {}),
      ...(responseDraft.quantity ? { quantity: responseDraft.quantity } : {}), ...(responseDraft.leadTime ? { leadTime: responseDraft.leadTime } : {}),
      createdAt: new Date().toISOString(), status: 'New', negotiation: [],
    };
    setOpportunities((current) => current.map((item) => item.id === selected.id ? { ...item, responses: [...item.responses, response] } : item));
    setSelected((current) => current ? { ...current, responses: [...current.responses, response] } : current);
    setShowResponse(false); setResponseDraft({ proposal: '', price: '', currency: 'USD', quantity: '', leadTime: '', email: '' });
    onToast('Your business response has been recorded.');
  };

  const updateResponse = async (opportunityId: string, responseId: string, status: ResponseStatus) => {
    const listing = opportunities.find((item) => item.id === opportunityId);
    if (!listing || listing.ownerAccountId !== activeAccountId || !listing.responses.some((response) => response.id === responseId)) { onToast('Only the listing owner can update a supplier or investor response.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/opportunities/${opportunityId}/responses/${responseId}`, { method: 'PATCH', body: { status } });
        await refreshSharedWorkspace();
        onToast(status === 'Accepted' ? 'Proposal accepted. The shared listing is now in discussion.' : `Response marked ${status.toLowerCase()}.`);
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not update the response.'); }
      return;
    }
    setOpportunities((current) => current.map((item) => item.id === opportunityId ? { ...item, status: status === 'Accepted' && item.status === 'Open' ? 'In discussion' : item.status, responses: item.responses.map((response) => response.id === responseId ? { ...response, status } : response) } : item));
    setSelected((current) => current?.id === opportunityId ? { ...current, status: status === 'Accepted' && current.status === 'Open' ? 'In discussion' : current.status, responses: current.responses.map((response) => response.id === responseId ? { ...response, status } : response) } : current);
    onToast(status === 'Accepted' ? 'Proposal accepted. The listing is now marked In discussion.' : `Response marked ${status.toLowerCase()}.`);
  };

  const updateListingStatus = async (opportunityId: string, status: OpportunityStatus) => {
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/opportunities/${opportunityId}`, { method: 'PATCH', body: { status } });
        await refreshSharedWorkspace();
        onToast(`Shared opportunity marked ${status.toLowerCase()}.`);
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not update this opportunity.'); }
      return;
    }
    setOpportunities((current) => current.map((item) => item.id === opportunityId && item.ownerAccountId === activeAccountId ? { ...item, status } : item));
    setSelected((current) => current?.id === opportunityId && current.ownerAccountId === activeAccountId ? { ...current, status } : current);
    onToast(`Opportunity marked ${status.toLowerCase()}.`);
  };

  const updateResponseRecord = (opportunityId: string, responseId: string, updater: (response: OpportunityResponse) => OpportunityResponse) => {
    const updateItem = (item: Opportunity): Opportunity => item.id !== opportunityId ? item : {
      ...item,
      responses: item.responses.map((response) => response.id === responseId ? updater({ ...response, negotiation: response.negotiation || [] }) : response),
    };
    setOpportunities((current) => current.map(updateItem));
    setSelected((current) => current?.id === opportunityId ? updateItem(current) : current);
  };

  const sendNegotiationMessage = async (item: Opportunity, response: OpportunityResponse) => {
    if (item.ownerAccountId !== activeAccountId && response.accountId !== activeAccountId) { onToast('Only the buyer and responding supplier can access this negotiation.'); return; }
    const body = (negotiationDrafts[response.id] || '').trim();
    if (!body) { onToast('Write a message before sending.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/responses/${response.id}/messages`, { method: 'POST', body: { body } });
        await refreshSharedWorkspace();
        setNegotiationDrafts((current) => ({ ...current, [response.id]: '' }));
        onToast('Negotiation message sent to the shared deal thread.');
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not send the negotiation message.'); }
      return;
    }
    const message: NegotiationMessage = {
      id: `neg-${crypto.randomUUID()}`, accountId: activeAccountId, name: currentProfile.name, company: currentProfile.company,
      side: item.ownerAccountId === activeAccountId ? 'Buyer' : 'Supplier', body, createdAt: new Date().toISOString(), kind: 'message',
    };
    updateResponseRecord(item.id, response.id, (current) => ({ ...current, negotiation: [...(current.negotiation || []), message] }));
    setNegotiationDrafts((current) => ({ ...current, [response.id]: '' }));
    onToast('Negotiation message added to the private deal history.');
  };

  const requestBusinessMeeting = async (item: Opportunity, response: OpportunityResponse) => {
    const meetingAt = meetingDrafts[response.id];
    if (!meetingAt || Number.isNaN(new Date(meetingAt).getTime()) || new Date(meetingAt).getTime() < Date.now()) { onToast('Choose a future date and time for the meeting request.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/responses/${response.id}/meetings`, { method: 'POST', body: { meetingAt: new Date(meetingAt).toISOString() } });
        await refreshSharedWorkspace();
        setMeetingDrafts((current) => ({ ...current, [response.id]: '' }));
        onToast('Business meeting request sent to the other party.');
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not request this meeting.'); }
      return;
    }
    const meeting: NegotiationMessage = {
      id: `meeting-${crypto.randomUUID()}`, accountId: activeAccountId, name: currentProfile.name, company: currentProfile.company,
      side: item.ownerAccountId === activeAccountId ? 'Buyer' : 'Supplier', body: 'Business meeting requested',
      createdAt: new Date().toISOString(), kind: 'meeting-request', meetingAt, meetingStatus: 'Requested',
    };
    updateResponseRecord(item.id, response.id, (current) => ({ ...current, negotiation: [...(current.negotiation || []), meeting] }));
    setMeetingDrafts((current) => ({ ...current, [response.id]: '' }));
    onToast('Meeting request sent to the other business.');
  };

  const updateMeetingStatus = async (item: Opportunity, response: OpportunityResponse, messageId: string, status: 'Accepted' | 'Declined') => {
    const meeting = (response.negotiation || []).find((entry) => entry.id === messageId);
    if (!meeting || meeting.accountId === activeAccountId || (item.ownerAccountId !== activeAccountId && response.accountId !== activeAccountId)) { onToast('Only the receiving business can respond to this meeting request.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/meetings/${messageId}`, { method: 'PATCH', body: { status } });
        await refreshSharedWorkspace();
        onToast(`Meeting request ${status.toLowerCase()}.`);
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not update the meeting request.'); }
      return;
    }
    updateResponseRecord(item.id, response.id, (current) => ({
      ...current,
      negotiation: (current.negotiation || []).map((entry) => entry.id === messageId ? { ...entry, meetingStatus: status } : entry),
    }));
    onToast(`Meeting request ${status.toLowerCase()}.`);
  };

  const buyerIsOwner = (item: Opportunity) => item.kind !== 'Supplier offer';
  const currentUserIsBuyer = (item: Opportunity, response: OpportunityResponse) => buyerIsOwner(item) ? item.ownerAccountId === activeAccountId : response.accountId === activeAccountId;

  const openPurchaseOrder = (item: Opportunity, response: OpportunityResponse) => {
    if (!currentUserIsBuyer(item, response) || response.status !== 'Accepted') { onToast('The buyer can create an order after accepting a proposal.'); return; }
    if (response.purchaseOrder) { onToast(`This response already has ${response.purchaseOrder.number}.`); return; }
    if (item.kind !== 'Procurement / RFQ' && item.kind !== 'Supplier offer' && item.kind !== 'Services') { onToast('Purchase orders are available for procurement, supplier offers and services.'); return; }
    const parsedQuantity = response.quantity ? Number.parseFloat(response.quantity.replace(/,/g, '')) : Number.NaN;
    setOrderDraft({
      quantity: String(Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : item.quantity || 1),
      amount: response.price !== undefined ? String(response.price) : '',
      currency: response.currency || item.currency || 'USD',
      deliveryDate: item.deliveryDate || '', deliveryLocation: item.location || '',
      terms: 'Delivery, inspection and payment terms to be confirmed by both parties before fulfilment.',
    });
    setOrderTarget({ opportunityId: item.id, responseId: response.id });
  };

  const createPurchaseOrder = async () => {
    if (!orderTarget) return;
    const item = opportunities.find((entry) => entry.id === orderTarget.opportunityId);
    const response = item?.responses.find((entry) => entry.id === orderTarget.responseId);
    if (!item || !response || !currentUserIsBuyer(item, response) || response.status !== 'Accepted' || response.purchaseOrder) { onToast('This accepted proposal is no longer available for order creation.'); return; }
    const quantity = Number(orderDraft.quantity);
    const amount = Number(orderDraft.amount);
    if (!Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(amount) || amount <= 0) { onToast('Enter a valid order quantity and agreed total amount.'); return; }
    if (orderDraft.deliveryDate && deadlinePassed(orderDraft.deliveryDate)) { onToast('The delivery date must be today or later.'); return; }
    if (!orderDraft.deliveryLocation.trim()) { onToast('Add the delivery location before creating the order.'); return; }
    if (sharedMode) {
      try {
        const result = await sharedBusinessRequest<{ order: PurchaseOrder }>('/v1/b2b/orders', { method: 'POST', body: {
          responseId: response.id, quantity, unit: item.unit || 'units', amount, currency: orderDraft.currency,
          deliveryDate: orderDraft.deliveryDate, deliveryLocation: orderDraft.deliveryLocation.trim(), terms: orderDraft.terms.trim(),
        } });
        await refreshSharedWorkspace();
        setOrderTarget(null);
        onToast(`${result.order.type} ${result.order.number} created in the shared transaction workspace.`);
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not create the purchase order.'); }
      return;
    }
    const now = new Date().toISOString();
    const ownerIsBuyer = buyerIsOwner(item);
    const buyerProfile = ownerIsBuyer ? { id: item.ownerAccountId, name: item.ownerName, company: item.company } : { id: response.accountId, name: response.name, company: response.company };
    const supplierProfile = ownerIsBuyer ? { id: response.accountId, name: response.name, company: response.company } : { id: item.ownerAccountId, name: item.ownerName, company: item.company };
    const order: PurchaseOrder = {
      id: `po-${crypto.randomUUID()}`, number: `PO-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`,
      type: item.kind === 'Services' ? 'Service Order' : 'Purchase Order', status: 'Draft',
      buyerAccountId: buyerProfile.id, buyerName: buyerProfile.name, buyerCompany: buyerProfile.company,
      supplierAccountId: supplierProfile.id, supplierName: supplierProfile.name, supplierCompany: supplierProfile.company || 'Independent supplier',
      title: item.title, quantity, unit: item.unit || 'units', amount, currency: orderDraft.currency,
      deliveryDate: orderDraft.deliveryDate, deliveryLocation: orderDraft.deliveryLocation.trim(), terms: orderDraft.terms.trim(),
      createdAt: now, updatedAt: now,
      events: [{ id: `po-event-${crypto.randomUUID()}`, status: 'Draft', actorAccountId: activeAccountId, actorName: currentProfile.name, note: 'Order created by buyer; awaiting issue.', createdAt: now }],
    };
    updateResponseRecord(item.id, response.id, (current) => ({ ...current, purchaseOrder: order }));
    setOrderTarget(null);
    onToast(`${order.type} ${order.number} created as a draft.`);
  };

  const updatePurchaseOrderStatus = async (item: Opportunity, response: OpportunityResponse, nextStatus: PurchaseOrderStatus) => {
    const order = response.purchaseOrder;
    if (!order) return;
    const actor = activeAccountId === order.buyerAccountId ? 'buyer' : activeAccountId === order.supplierAccountId ? 'supplier' : null;
    if (!actor || !canTransitionPurchaseOrder(order.status, nextStatus, actor)) { onToast('This action is not available for your role or the current order stage.'); return; }
    if (sharedMode) {
      try {
        await sharedBusinessRequest(`/v1/b2b/orders/${order.id}`, { method: 'PATCH', body: { status: nextStatus } });
        await refreshSharedWorkspace();
        onToast(`${order.number} moved to ${nextStatus} in the shared order record.`);
      } catch (error) { onToast(error instanceof Error ? error.message : 'Could not update this order.'); }
      return;
    }
    const now = new Date().toISOString();
    const event: PurchaseOrderEvent = { id: `po-event-${crypto.randomUUID()}`, status: nextStatus, actorAccountId: activeAccountId, actorName: currentProfile.name, note: purchaseOrderTransitionNote(nextStatus), createdAt: now };
    updateResponseRecord(item.id, response.id, (current) => ({
      ...current,
      purchaseOrder: current.purchaseOrder ? { ...current.purchaseOrder, status: nextStatus, updatedAt: now, events: [...current.purchaseOrder.events, event] } : undefined,
    }));
    onToast(`${order.number} moved to ${nextStatus}.`);
  };

  const downloadPurchaseOrder = (order: PurchaseOrder) => {
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character] || character);
    const rows = [
      ['Order reference', order.number], ['Order type', order.type], ['Status', order.status],
      ['Buyer', `${order.buyerName} — ${order.buyerCompany}`],
      ['Supplier', `${order.supplierName} — ${order.supplierCompany}`],
      ['Requirement', order.title], ['Quantity', `${order.quantity.toLocaleString()} ${order.unit}`],
      ['Agreed total', money(order.amount, order.currency)],
      ['Required delivery', order.deliveryDate ? formatDate(order.deliveryDate) : 'Not specified'],
      ['Delivery / service location', order.deliveryLocation], ['Commercial terms', order.terms || 'To be agreed'],
    ];
    const history = order.events.map((event) => `<li><strong>${escapeHtml(event.status)}</strong> — ${escapeHtml(event.note)} <span>${escapeHtml(event.actorName)} · ${escapeHtml(new Date(event.createdAt).toLocaleString())}</span></li>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(order.number)}</title><style>body{font:14px/1.5 Arial,sans-serif;color:#18231f;margin:40px auto;max-width:850px;padding:0 24px}header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #123d32;padding-bottom:18px;margin-bottom:24px}h1{font-size:26px;margin:0;color:#123d32}header p{color:#66756d;margin:5px 0}header strong{font-size:13px;padding:6px 10px;border:1px solid #ccd8d1;border-radius:6px}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:11px;border-bottom:1px solid #dce5df}th{width:230px;color:#66756d;font-weight:600;background:#f4f7f5}h2{font-size:16px;margin:30px 0 10px;color:#123d32}ul{padding-left:20px}li{padding:7px 0;border-bottom:1px solid #edf1ee}li span{display:block;color:#66756d;font-size:11px}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:56px}.signatures div{border-top:1px solid #8c9a92;padding-top:8px;color:#66756d;font-size:11px}.notice{margin-top:28px;padding:12px;background:#f4f7f5;border-radius:7px;color:#66756d;font-size:11px}@media print{body{margin:0 auto;padding:0 8mm}}</style></head><body><header><div><h1>${escapeHtml(order.type)}</h1><p>NETWORK. CONNECT. TRADE. GROW.</p></div><strong>${escapeHtml(order.status)}</strong></header><table>${rows.map(([label,value])=>`<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('')}</table><h2>Order activity</h2><ul>${history || '<li>No activity recorded.</li>'}</ul><div class="signatures"><div>Buyer acknowledgement / signature</div><div>Supplier acknowledgement / signature</div></div><p class="notice">This document is generated from the NETWORK ${sharedMode ? 'shared business network' : 'local demonstration workspace'}. It is a commercial record draft, not a signed contract, proof of payment, escrow instruction or legal acceptance. Confirm all terms directly with the counterparty before fulfilment.</p></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${order.number.toLowerCase()}.html`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(`${order.number} document downloaded. Open it in a browser to print or save as PDF.`);
  };

  const exportPurchaseOrders = () => {
    const rows = [['PO number','Type','Status','Buyer','Supplier','Opportunity','Quantity','Unit','Total amount','Currency','Delivery date','Delivery location','Created'], ...purchaseOrders.map(({ item, order }) => [order.number, order.type, order.status, order.buyerCompany, order.supplierCompany, item.title, order.quantity, order.unit, order.amount, order.currency, order.deliveryDate, order.deliveryLocation, order.createdAt])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'network-business-orders.csv'; link.click(); URL.revokeObjectURL(url);
    onToast('Purchase order records exported to CSV.');
  };

  const renderNegotiationPanel = (item: Opportunity, response: OpportunityResponse) => {
    const messages = response.negotiation || [];
    const canAccess = item.ownerAccountId === activeAccountId || response.accountId === activeAccountId;
    if (!canAccess) return null;
    return <div className="b2b-negotiation-panel">
      <div className="b2b-negotiation-heading"><div><strong><MessagesSquare size={14}/> Negotiation history</strong><span>Buyer and responding supplier deal thread</span></div><span>{messages.length} updates</span></div>
      {messages.length ? <div className="b2b-negotiation-timeline">{messages.map((message) => <article key={message.id} className={`b2b-negotiation-message ${message.accountId === activeAccountId ? 'mine' : ''}`}>
        <div className="b2b-negotiation-message-head"><strong>{message.name} <small>{message.side}</small></strong><time>{new Date(message.createdAt).toLocaleString()}</time></div>
        <p>{message.body}</p>
        {message.kind === 'meeting-request' && <div className="b2b-meeting-request"><CalendarClock size={14}/><span>{new Date(message.meetingAt || '').toLocaleString()} · {message.meetingStatus || 'Requested'}</span>{message.accountId !== activeAccountId && message.meetingStatus === 'Requested' && <div><button className="button button-outline button-small" onClick={() => updateMeetingStatus(item, response, message.id, 'Declined')}>Decline</button><button className="button button-primary button-small" onClick={() => updateMeetingStatus(item, response, message.id, 'Accepted')}>Accept meeting</button></div>}</div>}
      </article>)}</div> : <div className="b2b-empty compact"><MessagesSquare size={20}/><strong>No negotiation history yet</strong><p>Keep commercial discussion and meeting requests attached to this opportunity.</p></div>}
      <div className="b2b-negotiation-compose"><textarea rows={2} value={negotiationDrafts[response.id] || ''} onChange={(event) => setNegotiationDrafts((current) => ({ ...current, [response.id]: event.target.value }))} placeholder="Discuss specifications, pricing, delivery or next steps..."/><div className="b2b-negotiation-compose-actions"><label><CalendarClock size={13}/><input type="datetime-local" value={meetingDrafts[response.id] || ''} onChange={(event) => setMeetingDrafts((current) => ({ ...current, [response.id]: event.target.value }))}/></label><button className="button button-outline button-small" onClick={() => requestBusinessMeeting(item, response)}>Request meeting</button><button className="button button-primary button-small" onClick={() => sendNegotiationMessage(item, response)}><Send size={13}/> Send</button></div></div>
    </div>;
  };

  const renderOrderForm = (item: Opportunity, response: OpportunityResponse) => orderTarget?.opportunityId === item.id && orderTarget.responseId === response.id ? <div className="b2b-order-form">
    <h4><ClipboardList size={15}/> Create {item.kind === 'Services' ? 'service order' : 'purchase order'}</h4>
    <div className="b2b-form-grid">
      <label>Order quantity<input type="number" min="1" step="1" value={orderDraft.quantity} onChange={(event) => setOrderDraft((current) => ({ ...current, quantity: event.target.value }))}/></label>
      <label>Agreed total amount<input type="number" min="0.01" step="0.01" value={orderDraft.amount} onChange={(event) => setOrderDraft((current) => ({ ...current, amount: event.target.value }))}/></label>
      <label>Currency<select value={orderDraft.currency} onChange={(event) => setOrderDraft((current) => ({ ...current, currency: event.target.value }))}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label>
      <label>Required delivery date<input type="date" value={orderDraft.deliveryDate} onChange={(event) => setOrderDraft((current) => ({ ...current, deliveryDate: event.target.value }))}/></label>
      <label className="b2b-wide">Delivery / service location<input value={orderDraft.deliveryLocation} onChange={(event) => setOrderDraft((current) => ({ ...current, deliveryLocation: event.target.value }))}/></label>
      <label className="b2b-wide">Commercial terms<textarea rows={3} value={orderDraft.terms} onChange={(event) => setOrderDraft((current) => ({ ...current, terms: event.target.value }))}/></label>
    </div>
    <div className="b2b-response-form-actions"><button className="button button-outline button-small" onClick={() => setOrderTarget(null)}>Cancel</button><button className="button button-primary button-small" onClick={createPurchaseOrder}>Create draft order <ArrowRight size={13}/></button></div>
  </div> : null;

  const renderQuoteComparison = (item: Opportunity) => <div className="b2b-quote-comparison">
    <div className="b2b-quote-comparison-head"><div><strong><Scale size={15}/> Supplier quotation comparison</strong><span>Compare the commercial responses received for this requirement.</span></div><span>{item.responseCount ?? item.responses.length} quotations</span></div>
    {item.responses.length ? <div className="b2b-quote-table-wrap"><table className="b2b-quote-table"><thead><tr><th>Supplier</th><th>Quoted amount</th><th>Quantity</th><th>Lead time</th><th>Status</th><th>Action</th></tr></thead><tbody>{item.responses.map((response) => <tr key={response.id}><td><strong>{response.company || 'Independent supplier'}</strong><small>{response.name}</small></td><td>{response.price !== undefined ? money(response.price, response.currency || item.currency) : 'Not quoted'}</td><td>{response.quantity || '—'} {item.unit || ''}</td><td>{response.leadTime || '—'}</td><td><span className={`b2b-status response-${response.status.toLowerCase()}`}>{response.status}</span></td><td><button className="button button-outline button-small" onClick={() => { setDetailTab('responses'); setActiveNegotiationResponseId(response.id); }}>Discuss</button></td></tr>)}</tbody></table></div> : <div className="b2b-empty compact"><Scale size={22}/><strong>No quotations to compare</strong><p>Supplier responses will appear here as they arrive.</p></div>}
    <p className="b2b-compare-disclaimer">Amounts remain in their original currencies. Compare like-for-like quantities, specifications, delivery terms and currencies; no currency conversion or supplier verification is implied.</p>
  </div>;

  const renderTransactionsWorkspace = () => <div className="b2b-transactions-workspace">
    <div className="b2b-transaction-intro"><div><div className="eyebrow">COMMERCIAL WORKSPACE</div><h2>Business transactions</h2><p>Track buyer enquiries, supplier proposals, negotiations and purchase orders in one place.</p></div><div className="b2b-transaction-kpis"><span><strong>{transactionRows.length}</strong> enquiries</span><span><strong>{metrics.deals}</strong> active discussions</span><span><strong>{purchaseOrders.length}</strong> orders</span></div></div>
    <div className="b2b-transaction-subnav"><button className={transactionView === 'pipeline' ? 'active' : ''} onClick={() => setTransactionView('pipeline')}>Enquiry pipeline <span>{transactionRows.length}</span></button><button className={transactionView === 'orders' ? 'active' : ''} onClick={() => setTransactionView('orders')}>Purchase orders <span>{purchaseOrders.length}</span></button></div>
    {transactionView === 'pipeline' ? transactionRows.length ? <div className="b2b-transaction-list">{transactionRows.map(({ item, response }) => {
      const isBuyer = currentUserIsBuyer(item, response);
      const order = response.purchaseOrder;
      return <article className="b2b-transaction-card" key={`${item.id}-${response.id}`}>
        <div className="b2b-transaction-card-top"><span className="b2b-transaction-kind">{item.kind}</span><span className={`b2b-status response-${response.status.toLowerCase()}`}>{order ? order.status : response.status === 'Accepted' ? 'Negotiation / accepted' : response.status}</span></div>
        <h3>{item.title}</h3><div className="b2b-transaction-parties"><span><Building2 size={13}/>{isBuyer ? item.company : response.company || 'Independent supplier'}</span><ArrowRight size={13}/><span><Building2 size={13}/>{isBuyer ? response.company || 'Supplier' : item.company}</span></div>
        <div className="b2b-transaction-meta"><span>{isBuyer ? 'You are the buyer' : 'You are the supplier / respondent'}</span><span>{response.price !== undefined ? money(response.price, response.currency || item.currency) : 'Commercial terms open'}</span>{order && <span>{order.number}</span>}</div>
        <div className="b2b-response-actions"><button className="button button-outline button-small" onClick={() => { setSelected(item); setDetailTab('responses'); setActiveNegotiationResponseId(response.id); setShowResponse(false); }}>Open negotiation <MessagesSquare size={13}/></button>{order && <button className="button button-primary button-small" onClick={() => { setTransactionView('orders'); }}>View order <ArrowRight size={13}/></button>}</div>
      </article>;
    })}</div> : <div className="b2b-empty"><MessagesSquare size={30}/><h3>No business enquiries yet</h3><p>When you respond to an opportunity or receive a supplier proposal, the relationship will appear here.</p><button className="button button-primary" onClick={() => setActiveTab('All')}>Explore opportunities <ArrowRight size={14}/></button></div> : purchaseOrders.length ? <>
      <div className="b2b-orders-toolbar"><span>Orders where you are the buyer or supplier</span><button className="button button-outline button-small" onClick={exportPurchaseOrders}><FileText size={13}/> Export orders</button></div>
      <div className="b2b-order-list">{purchaseOrders.map(({ item, response, order }) => {
        const isBuyer = activeAccountId === order.buyerAccountId;
        const isSupplier = activeAccountId === order.supplierAccountId;
        const action: { label: string; next: PurchaseOrderStatus } | null = isBuyer && order.status === 'Draft' ? { label: 'Issue purchase order', next: 'Issued' } : isSupplier && order.status === 'Issued' ? { label: 'Acknowledge order', next: 'Acknowledged' } : isSupplier && order.status === 'Acknowledged' ? { label: 'Start production', next: 'In production' } : isSupplier && order.status === 'In production' ? { label: 'Mark shipped', next: 'Shipped' } : isSupplier && order.status === 'Shipped' ? { label: 'Mark delivered', next: 'Delivered' } : isBuyer && order.status === 'Delivered' ? { label: 'Confirm completion', next: 'Completed' } : null;
        return <article className="b2b-order-card" key={order.id}>
          <div className="b2b-order-card-head"><div><div className="b2b-order-number">{order.number} · {order.type}</div><h3>{order.title}</h3><span>{order.buyerCompany} <ArrowRight size={12}/> {order.supplierCompany}</span></div><span className={`b2b-status order-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{order.status}</span></div>
          <div className="b2b-order-facts"><span><strong>{order.quantity.toLocaleString()} {order.unit}</strong><small>Quantity</small></span><span><strong>{money(order.amount, order.currency)}</strong><small>Agreed total</small></span><span><strong>{order.deliveryDate ? formatDate(order.deliveryDate) : 'Not set'}</strong><small>Delivery date</small></span><span><strong>{order.deliveryLocation}</strong><small>Destination</small></span></div>
          <div className="b2b-order-progress">{(['Draft','Issued','Acknowledged','In production','Shipped','Delivered','Completed'] as PurchaseOrderStatus[]).map((stage, index) => <div key={stage} className={`b2b-order-stage ${order.events.some((event) => event.status === stage) ? 'reached' : ''} ${order.status === stage ? 'current' : ''}`}><i>{index + 1}</i><span>{stage}</span></div>)}</div>
          <div className="b2b-order-history">{order.events.slice(-3).reverse().map((event) => <span key={event.id}><time>{new Date(event.createdAt).toLocaleDateString()}</time> {event.actorName}: {event.note}</span>)}</div>
          <div className="b2b-order-actions"><span>{isBuyer ? 'Buyer controls' : isSupplier ? 'Supplier controls' : 'Read-only'}</span><div>{action && <button className="button button-primary button-small" onClick={() => updatePurchaseOrderStatus(item, response, action.next)}>{action.label}</button>}{isBuyer && (order.status === 'Draft' || order.status === 'Issued') && <button className="button button-outline button-small" onClick={() => updatePurchaseOrderStatus(item, response, 'Cancelled')}>Cancel order</button>}<button className="button button-outline button-small" onClick={() => downloadPurchaseOrder(order)}>Download order</button><button className="button button-outline button-small" onClick={() => { setSelected(item); setDetailTab('responses'); setActiveNegotiationResponseId(response.id); }}>Open deal</button></div></div>
        </article>;
      })}</div>
    </> : <div className="b2b-empty"><ClipboardList size={30}/><h3>No purchase orders yet</h3><p>Accept a supplier quotation, create a draft purchase order and issue it to move the deal into fulfilment.</p><button className="button button-outline" onClick={() => setTransactionView('pipeline')}>View enquiry pipeline</button></div>}
  </div>;

  const exportResponses = (item: Opportunity) => {
    const rows = [['Name','Company','Email','Proposal','Price','Currency','Quantity','Lead time','Status','Submitted'], ...item.responses.map((response) => [response.name, response.company, response.email, response.proposal, response.price ?? '', response.currency ?? '', response.quantity ?? '', response.leadTime ?? '', response.status, response.createdAt])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-responses.csv`; link.click(); URL.revokeObjectURL(url);
    onToast('Opportunity responses exported to CSV.');
  };

  const tabItems: Array<'All' | OpportunityKind | 'My listings' | 'My responses' | 'Transactions'> = ['All', ...kindOptions, 'My listings', 'My responses', 'Transactions'];
  const [detailTab, setDetailTab] = useState<'overview' | 'responses' | 'compare'>('overview');

  return (
    <div className="b2b-opportunities-page">
      <div className="b2b-page-heading">
        <div><div className="eyebrow">BUSINESS OPPORTUNITIES</div><h1>Find your next business opportunity</h1><p>Discover investment, procurement requirements, suppliers, services and partnerships across the network.</p></div>
        <div className="b2b-heading-actions"><button className="button button-outline" onClick={() => { setForm({ ...blankForm, kind: 'Supplier offer' }); setShowCreate(true); }}><Store size={15}/> Offer products or services</button><button className="button button-primary" onClick={() => { setForm(blankForm); setShowCreate(true); }}><Plus size={15}/> Post an opportunity</button></div>
      </div>
      <div className={`b2b-data-mode ${sharedMode ? 'is-shared' : ''}`}>
        <span className="b2b-data-mode-indicator" />
        <div><strong>{sharedMode ? 'Shared business network' : sharedLoading ? 'Connecting to shared business network…' : 'Local demonstration workspace'}</strong><small>{sharedMode ? 'Opportunities, responses, negotiation messages and purchase orders are stored on the shared API and visible to their authorised participants.' : sharedError ? `${sharedError} Your local demo data remains available.` : 'To collaborate with other accounts and browsers, sign in through More → Shared Network, then return here.'}</small></div>
        {!sharedMode && onOpenSharedNetwork && <button className="button button-outline button-small" onClick={onOpenSharedNetwork}>Connect shared account <ArrowRight size={13}/></button>}
      </div>
      <div className="b2b-metrics-grid">
        <article><span>Open opportunities</span><strong>{metrics.open}</strong><small>Across all business categories</small></article>
        <article><span>Investment opportunities</span><strong>{metrics.investment}</strong><small>Funding and investor discovery</small></article>
        <article><span>Procurement requirements</span><strong>{metrics.procurement}</strong><small>Buyer requests and RFQs</small></article>
        <article><span>Active deal discussions</span><strong>{metrics.deals}</strong><small>{metrics.orders} purchase / service orders created</small></article>
      </div>
      <section className="b2b-workspace-panel">
        <div className="b2b-tabs" role="tablist" aria-label="Business opportunity categories">
          {tabItems.map((item) => <button key={item} role="tab" aria-selected={activeTab === item} className={activeTab === item ? 'active' : ''} onClick={() => setActiveTab(item)}>{item}</button>)}
        </div>
        {activeTab === 'Transactions' ? renderTransactionsWorkspace() : <>
          <div className="b2b-filter-bar"><label className="b2b-search"><Search size={17}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, services, funding, suppliers or requirements"/></label><button className={`button button-outline button-small ${showFilters ? 'is-active' : ''}`} onClick={() => setShowFilters((value) => !value)}><SlidersHorizontal size={14}/> Filters</button><label className="b2b-sort"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option>Newest</option><option>Deadline soon</option><option>Most responses</option></select></label></div>
          {showFilters && <div className="b2b-advanced-filters"><label>Category<select value={industryFilter} onChange={(event) => setIndustryFilter(event.target.value)}><option>All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Market<select value={marketFilter} onChange={(event) => setMarketFilter(event.target.value)}><option>All markets</option>{['India','UAE','Saudi Arabia','Singapore','United Kingdom','Europe','Global'].map((market) => <option key={market}>{market}</option>)}</select></label><button className="text-button" onClick={() => { setIndustryFilter('All categories'); setMarketFilter('All markets'); setQuery(''); }}>Clear filters</button></div>}
          <div className="b2b-results-heading"><div><strong>{activeTab === 'My listings' ? 'My business listings' : activeTab === 'My responses' ? 'Opportunities I have responded to' : activeTab === 'All' ? 'Opportunities across the network' : activeTab}</strong><span>{filtered.length} results · Respond directly to the business owner</span></div><span className="b2b-private-note"><ShieldCheck size={13}/> {sharedMode ? 'Private deal information is visible only to the buyer, supplier and authorised platform operations.' : 'Business enquiries stay private to participants in this local demonstration workspace.'}</span></div>
          {filtered.length ? <div className="b2b-opportunity-grid">{filtered.map((item) => {
            const mine = item.ownerAccountId === activeAccountId;
            const responded = item.responses.some((response) => response.accountId === activeAccountId);
            return <article className="b2b-opportunity-card" key={item.id}>
              <div className="b2b-card-top"><span className={`b2b-kind-icon kind-${item.kind.toLowerCase().replace(/[^a-z]+/g, '-')}`}>{opportunityIcon(item.kind)}</span><span className={`b2b-status ${deadlinePassed(item.deadline) && item.status === 'Open' ? 'closed' : item.status.toLowerCase().replace(' ', '-')}`}>{deadlinePassed(item.deadline) && item.status === 'Open' ? 'Deadline passed' : item.status}</span></div>
              <div className="b2b-kind-label">{item.kind.toUpperCase()} · {item.category}</div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <div className="b2b-company-line"><Building2 size={14}/><strong>{item.company}</strong><span>by {item.ownerName}</span></div>
              <div className="b2b-card-meta"><span><MapPin size={13}/>{item.location}</span><span><Target size={13}/>{item.targetMarket}</span></div>
              <div className="b2b-card-value"><strong>{budgetLabel(item)}</strong><span>{item.deadline ? `Respond by ${formatDate(item.deadline)}` : 'Flexible timeline'}</span></div>
              <div className="b2b-card-foot"><span><Users size={13}/>{item.responseCount ?? item.responses.length} responses</span><button className="button button-outline button-small" onClick={() => { setSelected(item); setDetailTab(mine ? 'responses' : 'overview'); setShowResponse(false); }}> {mine ? 'Manage listing' : responded ? 'View response' : 'View opportunity'} <ArrowRight size={14}/></button></div>
            </article>;
          })}</div> : <div className="b2b-empty"><BriefcaseBusiness size={30}/><h3>No matching opportunities</h3><p>Try another filter or post your own requirement to attract relevant businesses.</p><button className="button button-primary" onClick={() => { setForm(blankForm); setShowCreate(true); }}><Plus size={15}/> Post an opportunity</button></div>}
        </>}
      </section>

      {showCreate && <div className="b2b-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}><section className="b2b-modal" role="dialog" aria-modal="true" aria-labelledby="b2b-create-title"><header><div><div className="eyebrow">CREATE A BUSINESS LISTING</div><h2 id="b2b-create-title">Post a business opportunity</h2><p>Be specific about the requirement so the right companies can respond.</p></div><button className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={18}/></button></header><div className="b2b-form-scroll">
        <div className="b2b-form-grid"><label>Opportunity type<select value={form.kind} onChange={(event) => setForm((current) => ({ ...current, kind: event.target.value as OpportunityKind }))}>{kindOptions.map((kind) => <option key={kind}>{kind}</option>)}</select></label><label>Industry / category<select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label className="b2b-wide">Listing title *<input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder={form.kind === 'Procurement / RFQ' ? 'e.g. RFQ: 10,000 units of...' : form.kind === 'Investment' ? 'e.g. Seed investment opportunity for...' : form.kind === 'Supplier offer' ? 'e.g. Manufacturer offering...' : form.kind === 'Services' ? 'e.g. Seeking a partner for...' : 'e.g. Looking for a regional distribution partner'} maxLength={140}/></label><label>Company / organisation *<input value={form.company} onChange={(event) => setForm((current) => ({ ...current, company: event.target.value }))} placeholder={currentProfile.company || 'Your company'}/></label><label>Your location *<input value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} placeholder="City, Country"/></label><label className="b2b-wide">Target market / delivery region *<input value={form.targetMarket} onChange={(event) => setForm((current) => ({ ...current, targetMarket: event.target.value }))} placeholder="e.g. UAE, Saudi Arabia, GCC"/></label><label className="b2b-wide">Description and requirements *<textarea rows={5} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Describe specifications, qualifications, terms, expected deliverables or investment thesis."/></label>
        {form.kind === 'Investment' && <><label>Funding stage<select value={form.fundingStage} onChange={(event) => setForm((current) => ({ ...current, fundingStage: event.target.value }))}>{['Pre-seed','Seed','Series A','Series B','Growth','Debt / project finance'].map((stage) => <option key={stage}>{stage}</option>)}</select></label><label>Amount seeking ({form.currency}) *<input type="number" min="1" value={form.amountSeeking} onChange={(event) => setForm((current) => ({ ...current, amountSeeking: event.target.value }))} placeholder="1500000"/></label></>}
        {form.kind === 'Procurement / RFQ' && <><label>Required quantity *<input type="number" min="1" value={form.quantity} onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} placeholder="10000"/></label><label>Unit<select value={form.unit} onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))}>{['units','pieces','tonnes','kilograms','litres','pallets','containers','licenses','projects'].map((unit) => <option key={unit}>{unit}</option>)}</select></label><label>Required delivery date<input type="date" value={form.deliveryDate} onChange={(event) => setForm((current) => ({ ...current, deliveryDate: event.target.value }))}/></label><label>Minimum order / lot size<input type="number" min="1" value={form.minOrderQuantity} onChange={(event) => setForm((current) => ({ ...current, minOrderQuantity: event.target.value }))} placeholder="Optional"/></label></>}
        {(form.kind === 'Procurement / RFQ' || form.kind === 'Services' || form.kind === 'Partnership') && <><label>Budget minimum<input type="number" min="0" value={form.budgetMin} onChange={(event) => setForm((current) => ({ ...current, budgetMin: event.target.value }))} placeholder="Optional"/></label><label>Budget maximum<input type="number" min="0" value={form.budgetMax} onChange={(event) => setForm((current) => ({ ...current, budgetMax: event.target.value }))} placeholder="Optional"/></label></>}
        <label>Currency<select value={form.currency} onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value }))}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label><label>Response deadline<input type="date" value={form.deadline} onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}/></label><label className="b2b-wide">Search tags <small>Separate with commas</small><input value={form.tags} onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))} placeholder="bulk order, B2B, GCC, distributor"/></label></div>
        <div className="b2b-form-note"><ShieldCheck size={14}/> Do not include confidential information in a public listing. Share sensitive documents only after confirming the other party and agreeing access terms.</div>
      </div><footer><button className="button button-outline" onClick={() => setShowCreate(false)}>Cancel</button><button className="button button-primary" onClick={createOpportunity}>Publish opportunity <ArrowUpRight size={15}/></button></footer></section></div>}

      {selected && <div className="b2b-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="b2b-modal b2b-detail-modal" role="dialog" aria-modal="true" aria-labelledby="b2b-detail-title"><header><div><div className="eyebrow">{selected.kind.toUpperCase()} · {selected.category}</div><h2 id="b2b-detail-title">{selected.title}</h2><p>{selected.company} · {selected.location}</p></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={18}/></button></header><div className="b2b-detail-scroll"><div className="b2b-detail-meta"><span><Building2 size={14}/>{selected.company}</span><span><MapPin size={14}/>{selected.location}</span><span><Target size={14}/>{selected.targetMarket}</span><span><Clock3 size={14}/>Deadline: {formatDate(selected.deadline)}</span></div><div className="b2b-detail-value"><strong>{budgetLabel(selected)}</strong>{selected.fundingStage && <span>{selected.fundingStage} round</span>}{selected.minOrderQuantity && <span>Minimum lot: {selected.minOrderQuantity.toLocaleString()} {selected.unit}</span>}{selected.deliveryDate && <span>Required delivery: {formatDate(selected.deliveryDate)}</span>}</div><div className="b2b-detail-section"><h3>Business requirement</h3><p>{selected.description}</p></div><div className="b2b-tags">{selected.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
        {selected.ownerAccountId === activeAccountId ? <><div className="b2b-owner-listing-controls"><div><strong>Manage listing</strong><span>Update the opportunity pipeline as discussions progress.</span></div><label>Listing status<select value={selected.status} onChange={(event) => updateListingStatus(selected.id, event.target.value as OpportunityStatus)}><option>Open</option><option>In discussion</option><option>Shortlisted</option><option>Closed</option></select></label></div><div className="b2b-detail-tabs"><button className={detailTab === 'overview' ? 'active' : ''} onClick={() => setDetailTab('overview')}>Listing details</button><button className={detailTab === 'responses' ? 'active' : ''} onClick={() => setDetailTab('responses')}>Responses ({selected.responses.length})</button>{selected.kind === 'Procurement / RFQ' && <button className={detailTab === 'compare' ? 'active' : ''} onClick={() => setDetailTab('compare')}>Compare quotations</button>}</div>{detailTab === 'responses' && <div className="b2b-responses-list">{selected.responses.length ? selected.responses.map((response) => <article key={response.id} className="b2b-response-card"><div className="b2b-response-head"><div><strong>{response.name}</strong><span>{response.company || 'Independent'} · {new Date(response.createdAt).toLocaleDateString()}</span></div><span className={`b2b-status response-${response.status.toLowerCase()}`}>{response.status}</span></div><p>{response.proposal}</p><div className="b2b-response-meta">{response.price !== undefined && <span>Quote: {money(response.price, response.currency || 'USD')}</span>}{response.quantity && <span>Quantity: {response.quantity}</span>}{response.leadTime && <span>Lead time: {response.leadTime}</span>}{response.email && <span>Contact: {response.email}</span>}{response.purchaseOrder && <span>{response.purchaseOrder.number} · {response.purchaseOrder.status}</span>}</div><div className="b2b-response-actions"><button className="button button-outline button-small" onClick={() => setActiveNegotiationResponseId(activeNegotiationResponseId === response.id ? null : response.id)}><MessagesSquare size={13}/> {activeNegotiationResponseId === response.id ? 'Close negotiation' : 'Open negotiation'}</button>{response.status !== 'Accepted' && <><button className="button button-outline button-small" onClick={() => updateResponse(selected.id, response.id, 'Shortlisted')}>Shortlist</button><button className="button button-outline button-small" onClick={() => updateResponse(selected.id, response.id, 'Declined')}>Decline</button><button className="button button-primary button-small" onClick={() => updateResponse(selected.id, response.id, 'Accepted')}>Accept proposal</button></>}{response.status === 'Accepted' && !response.purchaseOrder && (selected.kind === 'Procurement / RFQ' || selected.kind === 'Supplier offer' || selected.kind === 'Services') && currentUserIsBuyer(selected, response) && <button className="button button-primary button-small" onClick={() => openPurchaseOrder(selected, response)}><ClipboardList size={13}/> Create order</button>}</div>{activeNegotiationResponseId === response.id && renderNegotiationPanel(selected, response)}{renderOrderForm(selected, response)}</article>) : <div className="b2b-empty compact"><Users size={25}/><strong>No responses yet</strong><p>Supplier quotations, proposals and investor enquiries will appear here.</p></div>}<button className="button button-outline button-small" onClick={() => exportResponses(selected)}><FileText size={14}/> Export responses</button></div>}{detailTab === 'compare' && renderQuoteComparison(selected)}</> : <div className="b2b-respond-area">{selected.responses.some((response) => response.accountId === activeAccountId) ? <><div className="b2b-response-submitted"><CheckCircle2 size={20}/><div><strong>You have responded to this opportunity</strong><span>{selected.responses.find((response) => response.accountId === activeAccountId)?.status || 'New'} · {sharedMode ? 'Your response is saved to the shared business network.' : 'Your response is saved in this browser.'}</span></div></div>{(() => { const ownResponse = selected.responses.find((response) => response.accountId === activeAccountId); return ownResponse ? <>{ownResponse.purchaseOrder && <div className="b2b-form-note"><ClipboardList size={14}/> {ownResponse.purchaseOrder.number} · {ownResponse.purchaseOrder.status}. Open Business transactions to manage the order.</div>}<button className="button button-outline button-small" onClick={() => setActiveNegotiationResponseId(activeNegotiationResponseId === ownResponse.id ? null : ownResponse.id)}><MessagesSquare size={13}/> {activeNegotiationResponseId === ownResponse.id ? 'Close negotiation' : 'Open negotiation history'}</button>{selected.kind === 'Supplier offer' && ownResponse.status === 'Accepted' && !ownResponse.purchaseOrder && <button className="button button-primary button-small" onClick={() => openPurchaseOrder(selected, ownResponse)}><ClipboardList size={13}/> Create order</button>}{activeNegotiationResponseId === ownResponse.id && renderNegotiationPanel(selected, ownResponse)}</> : null; })()}</> : (selected.status === 'Closed' || deadlinePassed(selected.deadline)) ? <div className="b2b-form-note">This listing is no longer accepting responses.</div> : !showResponse ? <button className="button button-primary full-button" onClick={() => setShowResponse(true)}>Respond to this opportunity <Send size={15}/></button> : <div className="b2b-response-form"><h3>{selected.kind === 'Procurement / RFQ' ? 'Submit supplier quotation' : selected.kind === 'Investment' ? 'Request investor introduction' : 'Send a business proposal'}</h3><label>Proposal / message *<textarea rows={4} value={responseDraft.proposal} onChange={(event) => setResponseDraft((current) => ({ ...current, proposal: event.target.value }))} placeholder="Explain your offer, relevant capability and next step."/></label><div className="b2b-form-grid"><label>Quoted price / amount<input type="number" min="0" value={responseDraft.price} onChange={(event) => setResponseDraft((current) => ({ ...current, price: event.target.value }))} placeholder="Optional"/></label><label>Currency<select value={responseDraft.currency} onChange={(event) => setResponseDraft((current) => ({ ...current, currency: event.target.value }))}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></label><label>Available quantity<input value={responseDraft.quantity} onChange={(event) => setResponseDraft((current) => ({ ...current, quantity: event.target.value }))} placeholder="Optional"/></label><label>Lead time / availability<input value={responseDraft.leadTime} onChange={(event) => setResponseDraft((current) => ({ ...current, leadTime: event.target.value }))} placeholder="e.g. 6 weeks"/></label><label className="b2b-wide">Business email<input type="email" value={responseDraft.email} onChange={(event) => setResponseDraft((current) => ({ ...current, email: event.target.value }))} placeholder="you@company.com"/></label></div><div className="b2b-response-form-actions"><button className="button button-outline" onClick={() => setShowResponse(false)}>Cancel</button><button className="button button-primary" onClick={submitResponse}>Submit response <ArrowRight size={14}/></button></div></div>}</div>}</div></section></div>}
    </div>
  );
}
