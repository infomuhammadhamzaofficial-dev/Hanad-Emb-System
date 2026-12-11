-- ====================================================================
-- HAND EMBROIDERY DEPARTMENT (H-EMB) PRODUCTION & INVENTORY MANAGEMENT
-- PostgreSQL Schema for Neon Serverless Database
-- ====================================================================

-- 1. Contractors Master Table
CREATE TABLE IF NOT EXISTS contractors (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(50),
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Master Inventory (Aggregated Summary per Style Code + Category)
CREATE TABLE IF NOT EXISTS master_inventory (
    id SERIAL PRIMARY KEY,
    sr_no INT,
    style_code VARCHAR(100) NOT NULL,
    ship VARCHAR(50) DEFAULT '',
    category VARCHAR(50) NOT NULL,
    cut_qty INT NOT NULL DEFAULT 0,
    
    -- Receiving Summary
    received_qty INT NOT NULL DEFAULT 0,
    balance_from_stock INT GENERATED ALWAYS AS (cut_qty - received_qty) STORED,
    date_receive VARCHAR(255),
    challan_rec VARCHAR(255),
    
    -- Dispatch Summary
    dispatch_from_hemb INT NOT NULL DEFAULT 0,
    balance_from_hemb INT GENERATED ALWAYS AS (received_qty - dispatch_from_hemb) STORED,
    total_balance INT GENERATED ALWAYS AS (cut_qty - dispatch_from_hemb) STORED,
    date_dispatch VARCHAR(255),
    challan_dis VARCHAR(255),
    
    -- Contractor & Remarks
    contractor_name VARCHAR(100),
    target_date VARCHAR(50),
    status VARCHAR(30) DEFAULT 'In Progress',
    remarks TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Composite unique key on (style_code, category)
    CONSTRAINT uq_style_category UNIQUE (style_code, category)
);

-- 3. Individual Receiving Log (Every receiving challan entry saved on a new line)
CREATE TABLE IF NOT EXISTS receiving_log (
    id SERIAL PRIMARY KEY,
    sr_no INT,
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    contractor_name VARCHAR(100),
    cut_qty INT DEFAULT 0,
    received_qty INT NOT NULL DEFAULT 0,
    date_receive VARCHAR(100) NOT NULL,
    challan_rec VARCHAR(100),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Individual Dispatch Log (Every dispatch challan entry saved on a new line)
CREATE TABLE IF NOT EXISTS dispatch_log (
    id SERIAL PRIMARY KEY,
    sr_no INT,
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    contractor_name VARCHAR(100),
    dispatch_qty INT NOT NULL DEFAULT 0,
    date_dispatch VARCHAR(100) NOT NULL,
    challan_dis VARCHAR(100),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Daily Final Style Report
CREATE TABLE IF NOT EXISTS final_style_report (
    id SERIAL PRIMARY KEY,
    report_date DATE NOT NULL DEFAULT CURRENT_DATE,
    serial_no INT NOT NULL,
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    contractor_name VARCHAR(100),
    cut_qty INT DEFAULT 0,
    received_qty INT DEFAULT 0,
    balance_from_stock INT DEFAULT 0,
    balance_from_hemb INT DEFAULT 0,
    time_remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Application Users & Role-Based Access Control
CREATE TABLE IF NOT EXISTS app_users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(30) DEFAULT 'Operator',
    permissions JSONB,
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Payment & Rate Approval Sheet (Period-separated Rate Approval Table)
CREATE TABLE IF NOT EXISTS payment_sheet (
    id SERIAL PRIMARY KEY,
    period VARCHAR(150) NOT NULL,
    sr_no INT,
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    contractor_name VARCHAR(100),
    cut_qty INT NOT NULL DEFAULT 0,
    prod_pcs_qty INT NOT NULL DEFAULT 0,
    remarks_1 TEXT DEFAULT '',
    balance_from_stock INT NOT NULL DEFAULT 0,
    balance_from_hemb INT NOT NULL DEFAULT 0,
    total_balance INT NOT NULL DEFAULT 0,
    is_flagged BOOLEAN DEFAULT FALSE,
    payment_channel VARCHAR(50) DEFAULT 'stock_direct', -- 'stock_direct', 'dorie', 'floor_transfer'
    target_floor VARCHAR(100) DEFAULT '',
    floor_challan_no VARCHAR(100) DEFAULT '',
    floor_received_by VARCHAR(100) DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Rate Approval Time Periods Archive & Setup
CREATE TABLE IF NOT EXISTS rate_approval_periods (
    id VARCHAR(100) PRIMARY KEY,
    period_name VARCHAR(150) NOT NULL,
    start_date VARCHAR(50),
    end_date VARCHAR(50),
    department VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Active',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for ultra fast lookup by Style Code + Category, Users & Payment
CREATE INDEX IF NOT EXISTS idx_master_style_cat ON master_inventory(style_code, category);
CREATE INDEX IF NOT EXISTS idx_rec_style_cat ON receiving_log(style_code, category);
CREATE INDEX IF NOT EXISTS idx_dis_style_cat ON dispatch_log(style_code, category);
CREATE INDEX IF NOT EXISTS idx_master_cont ON master_inventory(contractor_name);
CREATE INDEX IF NOT EXISTS idx_users_username ON app_users(username);
CREATE INDEX IF NOT EXISTS idx_payment_style_cat ON payment_sheet(style_code, category);
CREATE INDEX IF NOT EXISTS idx_payment_period ON payment_sheet(period);
CREATE INDEX IF NOT EXISTS idx_payment_channel ON payment_sheet(payment_channel);

-- 9. Trash & Recycle Bin (Soft Delete Audit & Instant Recovery)
CREATE TABLE IF NOT EXISTS trash_items (
    id VARCHAR(100) PRIMARY KEY,
    original_id VARCHAR(100),
    entity_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    subtitle TEXT,
    item_data JSONB NOT NULL,
    meta JSONB,
    deleted_by VARCHAR(100),
    deleted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_trash_type ON trash_items(entity_type);

-- 10. Contractor Parchas / Payment Slips History
CREATE TABLE IF NOT EXISTS contractor_parchas (
    id VARCHAR(100) PRIMARY KEY,
    parcha_no VARCHAR(100) NOT NULL UNIQUE,
    contractor_name VARCHAR(100) NOT NULL,
    period VARCHAR(150),
    slip_date DATE DEFAULT CURRENT_DATE,
    total_pieces INT DEFAULT 0,
    gross_amount NUMERIC(12, 2) DEFAULT 0,
    advance_amount NUMERIC(12, 2) DEFAULT 0,
    deduction_amount NUMERIC(12, 2) DEFAULT 0,
    bonus_amount NUMERIC(12, 2) DEFAULT 0,
    net_payable NUMERIC(12, 2) DEFAULT 0,
    items JSONB,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_parcha_cont ON contractor_parchas(contractor_name);
CREATE INDEX IF NOT EXISTS idx_parcha_no ON contractor_parchas(parcha_no);

-- 11. Pending Styles Manual Entries
CREATE TABLE IF NOT EXISTS pending_style_manual (
    id SERIAL PRIMARY KEY,
    sr_no INT,
    entry_date TEXT NOT NULL DEFAULT '',
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'Shirt',
    contractor_name VARCHAR(100) DEFAULT '',
    qty INT NOT NULL DEFAULT 0,
    pending_stage VARCHAR(50) NOT NULL DEFAULT 'not_received',
    floor VARCHAR(50) DEFAULT '',
    remarks TEXT DEFAULT '',
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_date TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Pending Styles Inline Remarks (Auto-Saved Notes)
CREATE TABLE IF NOT EXISTS pending_style_notes (
    id SERIAL PRIMARY KEY,
    style_code VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'Shirt',
    remarks TEXT DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(style_code, category)
);


