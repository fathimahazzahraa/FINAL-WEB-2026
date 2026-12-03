DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS leave_requests CASCADE;
DROP TABLE IF EXISTS leave_types CASCADE;
DROP TABLE IF EXISTS division_members CASCADE;
DROP TABLE IF EXISTS divisions CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(80) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'user', 'leader', 'hrd')),
    phone VARCHAR(30) DEFAULT '',
    address TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    join_date DATE NOT NULL DEFAULT CURRENT_DATE,
    annual_quota NUMERIC(4,1) NOT NULL DEFAULT 12.0 CHECK (annual_quota >= 0),
    initial_quota NUMERIC(4,1) NOT NULL DEFAULT 12.0 CHECK (initial_quota >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE divisions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    leader_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE division_members (
    id SERIAL PRIMARY KEY,
    division_id INTEGER NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE leave_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    code VARCHAR(30) UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    default_quota NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (default_quota >= 0),
    min_days_notice INTEGER CHECK (min_days_notice IS NULL OR min_days_notice >= 0),
    max_days_after INTEGER CHECK (max_days_after IS NULL OR max_days_after >= 0),
    requires_attachment BOOLEAN NOT NULL DEFAULT FALSE,
    deducts_annual_quota BOOLEAN NOT NULL DEFAULT FALSE,
    min_tenure_months INTEGER NOT NULL DEFAULT 0 CHECK (min_tenure_months >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE leave_requests (
    id SERIAL PRIMARY KEY,
    request_code VARCHAR(40) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
    leave_type_id INTEGER NOT NULL REFERENCES leave_types(id) ON DELETE RESTRICT,
    is_half_day BOOLEAN NOT NULL DEFAULT FALSE,
    request_date DATE NOT NULL DEFAULT CURRENT_DATE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days NUMERIC(4,1) NOT NULL CHECK (total_days > 0),
    reason TEXT NOT NULL,
    handover_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    handover_notes TEXT DEFAULT '',
    attachment_url TEXT DEFAULT '',
    leave_address TEXT NOT NULL,
    emergency_phone VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'Approved by Leader', 'Approved', 'Rejected', 'Rejected by HRD', 'Cancelled')),
    leader_approver_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    leader_approved_at TIMESTAMP,
    leader_notes TEXT DEFAULT '',
    hrd_approver_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    hrd_approved_at TIMESTAMP,
    hrd_notes TEXT DEFAULT '',
    rejection_reason TEXT DEFAULT '',
    cancellation_reason TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_leave_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_handover_not_self CHECK (handover_user_id IS NULL OR handover_user_id <> user_id)
);

CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(200) DEFAULT '/leaves',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_leave_requests_user_id ON leave_requests(user_id);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);
CREATE INDEX idx_leave_requests_dates ON leave_requests(user_id, start_date, end_date);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);