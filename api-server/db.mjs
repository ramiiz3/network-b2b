import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function defaultDatabasePath() {
  if (process.env.NETWORK_DB_PATH) return process.env.NETWORK_DB_PATH;
  // Hostinger redeploys the application code. Keep production data in the
  // account home directory, outside the deployed project/build directory.
  if (process.env.NODE_ENV === 'production') {
    const dataRoot = process.env.NETWORK_DATA_DIR || process.env.HOME || process.cwd();
    return resolve(dataRoot, '.network-b2b', 'networking.sqlite');
  }
  return './api-server/data/networking.sqlite';
}

export function createDatabase(databasePath = defaultDatabasePath()) {
  const absolutePath = resolve(databasePath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  const db = new DatabaseSync(absolutePath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      headline TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL DEFAULT '',
      about TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'connections')),
      show_in_discovery INTEGER NOT NULL DEFAULT 1 CHECK (show_in_discovery IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS profiles_discovery_idx ON profiles(show_in_discovery, visibility, updated_at);
    CREATE INDEX IF NOT EXISTS profiles_location_idx ON profiles(location);
    CREATE INDEX IF NOT EXISTS profiles_industry_idx ON profiles(industry);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS connection_requests (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'withdrawn')),
      message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (sender_id <> receiver_id)
    );
    CREATE INDEX IF NOT EXISTS connection_requests_sender_idx ON connection_requests(sender_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS connection_requests_receiver_idx ON connection_requests(receiver_id, status, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_direction_idx ON connection_requests(sender_id, receiver_id) WHERE status = 'pending';

    CREATE TABLE IF NOT EXISTS connections (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      connected_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, connected_user_id),
      CHECK (user_id <> connected_user_id)
    );
    CREATE INDEX IF NOT EXISTS connections_reverse_idx ON connections(connected_user_id, user_id);

    CREATE TABLE IF NOT EXISTS blocks (
      blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id),
      CHECK (blocker_id <> blocked_id)
    );

    CREATE TABLE IF NOT EXISTS direct_conversations (
      id TEXT PRIMARY KEY,
      direct_key TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS direct_conversation_members (
      conversation_id TEXT NOT NULL REFERENCES direct_conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      last_read_at TEXT,
      PRIMARY KEY (conversation_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS direct_conversation_members_user_idx ON direct_conversation_members(user_id, conversation_id);
    CREATE TABLE IF NOT EXISTS direct_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES direct_conversations(id) ON DELETE CASCADE,
      sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      edited_at TEXT,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS direct_messages_conversation_idx ON direct_messages(conversation_id, created_at);

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      subject_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL,
      company_type TEXT NOT NULL DEFAULT 'Private company',
      size TEXT NOT NULL DEFAULT '1–10 employees',
      headquarters TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      about TEXT NOT NULL,
      services_json TEXT NOT NULL DEFAULT '[]',
      founded TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'not_requested' CHECK (verification_status IN ('not_requested','pending_review','verified','needs_info','rejected','suspended')),
      verification_email TEXT NOT NULL DEFAULT '',
      verification_note TEXT NOT NULL DEFAULT '',
      verified_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS companies_discovery_idx ON companies(industry, headquarters, created_at DESC);
    CREATE INDEX IF NOT EXISTS companies_owner_idx ON companies(owner_user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS company_team_members (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'Member' CHECK (role IN ('Owner','Admin','Member')),
      status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('active','invited')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS company_team_company_idx ON company_team_members(company_id, created_at);
    CREATE INDEX IF NOT EXISTS company_team_user_idx ON company_team_members(user_id, company_id);

    CREATE TABLE IF NOT EXISTS company_followers (
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (company_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS company_followers_user_idx ON company_followers(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS company_verification_requests (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      submitted_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      verification_email TEXT NOT NULL,
      evidence_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','verified','needs_info','rejected')),
      submitted_at TEXT NOT NULL,
      reviewed_at TEXT,
      reviewer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS company_verification_status_idx ON company_verification_requests(status, submitted_at DESC);

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '09:00',
      end_time TEXT NOT NULL DEFAULT '17:00',
      location TEXT NOT NULL DEFAULT '',
      format TEXT NOT NULL CHECK (format IN ('In person','Online','Hybrid')),
      host TEXT NOT NULL DEFAULT '',
      audience TEXT NOT NULL DEFAULT 'Public' CHECK (audience IN ('Public','Connections','Invite only')),
      event_url TEXT NOT NULL DEFAULT '',
      registration_url TEXT NOT NULL DEFAULT '',
      capacity INTEGER,
      price_type TEXT NOT NULL DEFAULT 'Free' CHECK (price_type IN ('Free','Paid')),
      ticket_price REAL,
      image TEXT NOT NULL DEFAULT 'event-founders',
      status TEXT NOT NULL DEFAULT 'Published' CHECK (status IN ('Published','Draft','Cancelled','Completed')),
      organizer_name TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_discovery_idx ON events(status, start_date, created_at DESC);
    CREATE INDEX IF NOT EXISTS events_owner_idx ON events(owner_user_id, start_date DESC);

    CREATE TABLE IF NOT EXISTS event_ticket_tiers (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
      currency TEXT NOT NULL DEFAULT 'USD',
      quantity_limit INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS event_ticket_tiers_event_idx ON event_ticket_tiers(event_id, sort_order);

    CREATE TABLE IF NOT EXISTS event_registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      attendee_name TEXT NOT NULL,
      attendee_email TEXT NOT NULL,
      attendee_company TEXT NOT NULL DEFAULT '',
      attendee_role TEXT NOT NULL DEFAULT '',
      ticket_tier_id TEXT NOT NULL REFERENCES event_ticket_tiers(id) ON DELETE RESTRICT,
      ticket_type TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      currency TEXT NOT NULL,
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      payment_status TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Registered' CHECK (status IN ('Registered','Checked in','Waitlisted','Cancelled')),
      confirmation_code TEXT NOT NULL UNIQUE,
      registered_at TEXT NOT NULL,
      checked_in_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS event_registrations_event_idx ON event_registrations(event_id, registered_at DESC);
    CREATE INDEX IF NOT EXISTS event_registrations_attendee_idx ON event_registrations(attendee_user_id, registered_at DESC);

    CREATE TABLE IF NOT EXISTS b2b_opportunities (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('Investment','Procurement / RFQ','Supplier offer','Services','Partnership')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL,
      target_market TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      budget_min REAL,
      budget_max REAL,
      amount_seeking REAL,
      funding_stage TEXT,
      quantity REAL,
      unit TEXT,
      min_order_quantity REAL,
      delivery_date TEXT,
      deadline TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In discussion','Shortlisted','Closed')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS b2b_opportunities_discovery_idx ON b2b_opportunities(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS b2b_opportunities_owner_idx ON b2b_opportunities(owner_user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS b2b_responses (
      id TEXT PRIMARY KEY,
      opportunity_id TEXT NOT NULL REFERENCES b2b_opportunities(id) ON DELETE CASCADE,
      respondent_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      respondent_name TEXT NOT NULL,
      respondent_company TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      proposal TEXT NOT NULL,
      price REAL,
      currency TEXT,
      quantity TEXT,
      lead_time TEXT,
      status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Shortlisted','Declined','Accepted')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(opportunity_id, respondent_user_id)
    );
    CREATE INDEX IF NOT EXISTS b2b_responses_opportunity_idx ON b2b_responses(opportunity_id, created_at);
    CREATE INDEX IF NOT EXISTS b2b_responses_user_idx ON b2b_responses(respondent_user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS b2b_deal_messages (
      id TEXT PRIMARY KEY,
      response_id TEXT NOT NULL REFERENCES b2b_responses(id) ON DELETE CASCADE,
      sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'message' CHECK (kind = 'message'),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS b2b_deal_messages_thread_idx ON b2b_deal_messages(response_id, created_at);

    CREATE TABLE IF NOT EXISTS b2b_meetings (
      id TEXT PRIMARY KEY,
      response_id TEXT NOT NULL REFERENCES b2b_responses(id) ON DELETE CASCADE,
      requester_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      proposed_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Requested' CHECK (status IN ('Requested','Accepted','Declined')),
      note TEXT NOT NULL DEFAULT 'Business meeting requested',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (requester_user_id <> recipient_user_id)
    );
    CREATE INDEX IF NOT EXISTS b2b_meetings_recipient_idx ON b2b_meetings(recipient_user_id, status, proposed_at);

    CREATE TABLE IF NOT EXISTS b2b_purchase_orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      response_id TEXT NOT NULL UNIQUE REFERENCES b2b_responses(id) ON DELETE RESTRICT,
      opportunity_id TEXT NOT NULL REFERENCES b2b_opportunities(id) ON DELETE RESTRICT,
      order_type TEXT NOT NULL CHECK (order_type IN ('Purchase Order','Service Order')),
      status TEXT NOT NULL CHECK (status IN ('Draft','Issued','Acknowledged','In production','Shipped','Delivered','Completed','Cancelled')),
      buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      buyer_name TEXT NOT NULL,
      buyer_company TEXT NOT NULL DEFAULT '',
      supplier_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      supplier_name TEXT NOT NULL,
      supplier_company TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit TEXT NOT NULL DEFAULT 'units',
      amount REAL NOT NULL CHECK (amount >= 0),
      currency TEXT NOT NULL,
      delivery_date TEXT,
      delivery_location TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (buyer_user_id <> supplier_user_id)
    );
    CREATE INDEX IF NOT EXISTS b2b_orders_buyer_idx ON b2b_purchase_orders(buyer_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS b2b_orders_supplier_idx ON b2b_purchase_orders(supplier_user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS b2b_purchase_order_events (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES b2b_purchase_orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS b2b_order_events_idx ON b2b_purchase_order_events(order_id, created_at);
  `);
  return db;
}
