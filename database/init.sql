-- ============================================================
-- 地下管网巡检三维可视化系统 - 数据库初始化脚本
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================================
-- 1. 用户与权限
-- ============================================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(256) NOT NULL,
    real_name VARCHAR(64),
    email VARCHAR(128) UNIQUE,
    phone VARCHAR(20),
    avatar_url VARCHAR(512),
    status VARCHAR(16) DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(32) NOT NULL UNIQUE,
    description VARCHAR(256),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_roles (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    resource VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL,
    description VARCHAR(256),
    UNIQUE(resource, action)
);

CREATE TABLE role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- ============================================================
-- 2. 管线数据
-- ============================================================

CREATE TYPE pipeline_type AS ENUM ('water', 'gas', 'sewage', 'drainage', 'telecom');
CREATE TYPE pipeline_status AS ENUM ('normal', 'warning', 'danger', 'maintenance', 'abandoned');

CREATE TABLE pipeline_layers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(64) NOT NULL,
    type pipeline_type NOT NULL UNIQUE,
    color VARCHAR(7) NOT NULL,
    visible BOOLEAN DEFAULT true,
    z_order INT DEFAULT 0,
    description VARCHAR(256)
);

CREATE TABLE pipelines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    layer_id UUID NOT NULL REFERENCES pipeline_layers(id),
    name VARCHAR(128),
    material VARCHAR(32),
    diameter REAL NOT NULL,
    depth REAL,
    status pipeline_status DEFAULT 'normal',
    path_points JSONB NOT NULL,  -- [{x, y, z}, ...]
    start_point GEOMETRY(PointZ, 4326),
    end_point GEOMETRY(PointZ, 4326),
    length_m REAL,
    install_date DATE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pipelines_layer ON pipelines(layer_id);
CREATE INDEX idx_pipelines_status ON pipelines(status);
CREATE INDEX idx_pipelines_start_point ON pipelines USING GIST(start_point);
CREATE INDEX idx_pipelines_end_point ON pipelines USING GIST(end_point);

-- ============================================================
-- 3. 传感器
-- ============================================================

CREATE TYPE sensor_type AS ENUM ('pressure', 'flow', 'temperature', 'gas_concentration', 'vibration', 'level');

CREATE TABLE sensors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pipeline_id UUID REFERENCES pipelines(id),
    name VARCHAR(128) NOT NULL,
    type sensor_type NOT NULL,
    position JSONB NOT NULL,  -- {x, y, z}
    geo_point GEOMETRY(PointZ, 4326),
    unit VARCHAR(16),
    threshold_min REAL,
    threshold_max REAL,
    status VARCHAR(16) DEFAULT 'online' CHECK (status IN ('online', 'offline', 'fault')),
    installed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sensors_pipeline ON sensors(pipeline_id);
CREATE INDEX idx_sensors_type ON sensors(type);
CREATE INDEX idx_sensors_geo ON sensors USING GIST(geo_point);

CREATE TABLE sensor_readings (
    id BIGSERIAL PRIMARY KEY,
    sensor_id UUID NOT NULL REFERENCES sensors(id),
    value REAL NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    quality VARCHAR(8) DEFAULT 'good' CHECK (quality IN ('good', 'bad', 'uncertain'))
);

CREATE INDEX idx_readings_sensor_time ON sensor_readings(sensor_id, timestamp DESC);

-- ============================================================
-- 4. 告警
-- ============================================================

CREATE TYPE alert_level AS ENUM ('info', 'warning', 'critical', 'emergency');
CREATE TYPE alert_status AS ENUM ('active', 'acknowledged', 'resolved', 'suppressed');

CREATE TABLE alert_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(128) NOT NULL,
    sensor_type sensor_type,
    pipeline_type pipeline_type,
    condition_expr VARCHAR(512) NOT NULL,
    level alert_level NOT NULL,
    dedup_window_sec INT DEFAULT 300,
    cooldown_sec INT DEFAULT 60,
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_id UUID REFERENCES alert_rules(id),
    sensor_id UUID REFERENCES sensors(id),
    pipeline_id UUID REFERENCES pipelines(id),
    level alert_level NOT NULL,
    status alert_status DEFAULT 'active',
    title VARCHAR(256) NOT NULL,
    description TEXT,
    position JSONB,
    dedup_key VARCHAR(128) NOT NULL,
    value REAL,
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_level ON alerts(level);
CREATE INDEX idx_alerts_dedup ON alerts(dedup_key, created_at DESC);
CREATE INDEX idx_alerts_sensor ON alerts(sensor_id);
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);

-- ============================================================
-- 5. 巡检
-- ============================================================

CREATE TYPE inspection_status AS ENUM ('planned', 'in_progress', 'completed', 'cancelled');

CREATE TABLE inspections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(256) NOT NULL,
    inspector_id UUID REFERENCES users(id),
    status inspection_status DEFAULT 'planned',
    planned_start TIMESTAMPTZ,
    planned_end TIMESTAMPTZ,
    actual_start TIMESTAMPTZ,
    actual_end TIMESTAMPTZ,
    notes TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE inspection_routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    inspection_id UUID NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
    waypoints JSONB NOT NULL,  -- [{x, y, z, order}, ...]
    pipeline_ids UUID[],
    total_distance_m REAL,
    estimated_duration_min INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE inspection_tracks (
    id BIGSERIAL PRIMARY KEY,
    inspection_id UUID NOT NULL REFERENCES inspections(id),
    position JSONB NOT NULL,  -- {x, y, z}
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    speed REAL,
    heading REAL
);

CREATE INDEX idx_tracks_inspection_time ON inspection_tracks(inspection_id, timestamp);

-- ============================================================
-- 6. 标注与协作
-- ============================================================

CREATE TYPE annotation_type AS ENUM ('marker', 'text', 'polygon', 'measurement', 'photo');

CREATE TABLE annotations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type annotation_type NOT NULL,
    title VARCHAR(256),
    content TEXT,
    position JSONB NOT NULL,
    style JSONB DEFAULT '{}',
    pipeline_id UUID REFERENCES pipelines(id),
    author_id UUID NOT NULL REFERENCES users(id),
    version INT DEFAULT 1,
    lock_owner UUID REFERENCES users(id),
    lock_expires TIMESTAMPTZ,
    visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_annotations_pipeline ON annotations(pipeline_id);
CREATE INDEX idx_annotations_author ON annotations(author_id);

CREATE TABLE annotation_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    annotation_id UUID NOT NULL REFERENCES annotations(id) ON DELETE CASCADE,
    version INT NOT NULL,
    content TEXT,
    position JSONB,
    style JSONB,
    edited_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 7. 时间轴快照
-- ============================================================

CREATE TABLE snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMPTZ NOT NULL,
    type VARCHAR(32) DEFAULT 'full' CHECK (type IN ('full', 'incremental')),
    state_data JSONB NOT NULL,
    pipeline_stats JSONB,
    alert_summary JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_snapshots_timestamp ON snapshots(timestamp DESC);

-- ============================================================
-- 8. 数据导入
-- ============================================================

CREATE TYPE import_status AS ENUM ('uploading', 'validating', 'processing', 'completed', 'failed');

CREATE TABLE import_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    filename VARCHAR(256) NOT NULL,
    file_type VARCHAR(32) NOT NULL,
    file_size BIGINT,
    status import_status DEFAULT 'uploading',
    total_records INT,
    processed_records INT DEFAULT 0,
    error_records INT DEFAULT 0,
    errors JSONB DEFAULT '[]',
    uploaded_by UUID REFERENCES users(id),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 9. 性能日志
-- ============================================================

CREATE TABLE performance_logs (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(32) NOT NULL,
    endpoint VARCHAR(256),
    method VARCHAR(8),
    duration_ms INT NOT NULL,
    status_code INT,
    user_id UUID,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_perf_logs_type ON performance_logs(type);
CREATE INDEX idx_perf_logs_created ON performance_logs(created_at DESC);
CREATE INDEX idx_perf_logs_endpoint ON performance_logs(endpoint);

-- ============================================================
-- 10. 种子数据
-- ============================================================

-- 角色
INSERT INTO roles (id, name, description) VALUES
    ('a0000000-0000-0000-0000-000000000001', 'admin', '系统管理员'),
    ('a0000000-0000-0000-0000-000000000002', 'inspector', '巡检人员'),
    ('a0000000-0000-0000-0000-000000000003', 'operator', '运维操作员'),
    ('a0000000-0000-0000-0000-000000000004', 'viewer', '只读查看者');

-- 权限
INSERT INTO permissions (id, resource, action, description) VALUES
    ('b0000000-0000-0000-0000-000000000001', 'pipeline', 'read', '查看管线'),
    ('b0000000-0000-0000-0000-000000000002', 'pipeline', 'write', '编辑管线'),
    ('b0000000-0000-0000-0000-000000000003', 'sensor', 'read', '查看传感器'),
    ('b0000000-0000-0000-0000-000000000004', 'alert', 'read', '查看告警'),
    ('b0000000-0000-0000-0000-000000000005', 'alert', 'acknowledge', '确认告警'),
    ('b0000000-0000-0000-0000-000000000006', 'inspection', 'read', '查看巡检'),
    ('b0000000-0000-0000-0000-000000000007', 'inspection', 'write', '管理巡检'),
    ('b0000000-0000-0000-0000-000000000008', 'annotation', 'read', '查看标注'),
    ('b0000000-0000-0000-0000-000000000009', 'annotation', 'write', '编辑标注'),
    ('b0000000-0000-0000-0000-000000000010', 'import', 'execute', '执行导入'),
    ('b0000000-0000-0000-0000-000000000011', 'export', 'execute', '执行导出'),
    ('b0000000-0000-0000-0000-000000000012', 'user', 'manage', '管理用户');

-- admin拥有所有权限
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'a0000000-0000-0000-0000-000000000001', id FROM permissions;

-- inspector权限
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000004'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000005'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000006'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000007'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000008'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000009'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000011');

-- 管线图层
INSERT INTO pipeline_layers (id, name, type, color, z_order) VALUES
    ('c0000000-0000-0000-0000-000000000001', '供水管线', 'water', '#2196F3', 1),
    ('c0000000-0000-0000-0000-000000000002', '燃气管线', 'gas', '#FFC107', 2),
    ('c0000000-0000-0000-0000-000000000003', '排污管线', 'sewage', '#795548', 3),
    ('c0000000-0000-0000-0000-000000000004', '排水管线', 'drainage', '#4CAF50', 4),
    ('c0000000-0000-0000-0000-000000000005', '通信管线', 'telecom', '#9C27B0', 5);

-- 默认管理员 (密码: admin123)
INSERT INTO users (id, username, password_hash, real_name, email) VALUES
    ('d0000000-0000-0000-0000-000000000001', 'admin', '$2a$10$8Kx5Gz9X7EqKZ3vF5fX0XeE1mYb2Vf3w9Y8Z7W6V5U4T3S2R1Q0P', '系统管理员', 'admin@pipeline.com');

INSERT INTO user_roles (user_id, role_id) VALUES
    ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

-- 示例管线数据
INSERT INTO pipelines (id, layer_id, name, material, diameter, depth, path_points, length_m) VALUES
    ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '供水主管A段', 'ductile_iron', 0.3, 2.5,
     '[{"x":0,"y":-2.5,"z":0},{"x":10,"y":-2.5,"z":0},{"x":20,"y":-2.5,"z":2},{"x":35,"y":-2.5,"z":2},{"x":50,"y":-2.5,"z":0}]', 50),
    ('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '供水主管B段', 'ductile_iron', 0.25, 2.8,
     '[{"x":50,"y":-2.8,"z":0},{"x":60,"y":-2.8,"z":5},{"x":75,"y":-2.8,"z":10},{"x":90,"y":-2.8,"z":10}]', 40),
    ('e0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', '燃气管线C段', 'steel', 0.15, 3.0,
     '[{"x":5,"y":-3.0,"z":-5},{"x":15,"y":-3.0,"z":-5},{"x":30,"y":-3.0,"z":-3},{"x":45,"y":-3.0,"z":-3},{"x":60,"y":-3.0,"z":-5}]', 55),
    ('e0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000003', '排污管线D段', 'pvc', 0.4, 4.0,
     '[{"x":-10,"y":-4.0,"z":3},{"x":0,"y":-4.0,"z":3},{"x":15,"y":-4.2,"z":3},{"x":30,"y":-4.5,"z":3},{"x":50,"y":-5.0,"z":3}]', 60),
    ('e0000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000005', '通信管线E段', 'hdpe', 0.1, 1.5,
     '[{"x":0,"y":-1.5,"z":-10},{"x":20,"y":-1.5,"z":-10},{"x":40,"y":-1.5,"z":-8},{"x":60,"y":-1.5,"z":-8}]', 60);

-- 示例传感器
INSERT INTO sensors (id, pipeline_id, name, type, position, unit, threshold_min, threshold_max) VALUES
    ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', '压力传感器-A1', 'pressure', '{"x":25,"y":-2.5,"z":1}', 'MPa', 0.1, 0.6),
    ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', '流量传感器-A2', 'flow', '{"x":40,"y":-2.5,"z":1.5}', 'm³/h', 0, 100),
    ('f0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000003', '气体浓度-C1', 'gas_concentration', '{"x":30,"y":-3.0,"z":-4}', 'ppm', 0, 50),
    ('f0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000004', '液位传感器-D1', 'level', '{"x":20,"y":-4.2,"z":3}', 'm', 0, 3.5),
    ('f0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000002', '温度传感器-B1', 'temperature', '{"x":70,"y":-2.8,"z":8}', '°C', -10, 60);

-- 告警规则
INSERT INTO alert_rules (id, name, sensor_type, condition_expr, level, dedup_window_sec) VALUES
    ('10000000-0000-0000-0000-000000000001', '压力超标告警', 'pressure', 'value > threshold_max', 'warning', 300),
    ('10000000-0000-0000-0000-000000000002', '气体泄漏告警', 'gas_concentration', 'value > threshold_max', 'critical', 300),
    ('10000000-0000-0000-0000-000000000003', '流量异常告警', 'flow', 'value > threshold_max * 1.5', 'warning', 600);

-- ============================================================
-- 11. 应急管理
-- ============================================================

CREATE TYPE emergency_severity AS ENUM ('level1', 'level2', 'level3', 'level4');
CREATE TYPE emergency_status AS ENUM ('declared', 'escalated', 'resolving', 'resolved', 'closed');

CREATE TABLE emergencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    severity emergency_severity NOT NULL DEFAULT 'level1',
    status emergency_status NOT NULL DEFAULT 'declared',
    pipeline_id UUID REFERENCES pipelines(id),
    location JSONB,
    affected_radius REAL DEFAULT 0,
    declared_by UUID REFERENCES users(id) NOT NULL,
    declared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    escalated_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    resolution_notes TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE emergency_personnel (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    emergency_id UUID NOT NULL REFERENCES emergencies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    role VARCHAR(100),
    position JSONB,
    status VARCHAR(50) DEFAULT 'dispatched' CHECK (status IN ('dispatched', 'en_route', 'on_site', 'completed')),
    dispatched_at TIMESTAMPTZ DEFAULT NOW(),
    arrived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE emergency_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    emergency_id UUID NOT NULL REFERENCES emergencies(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    description TEXT,
    actor_id UUID REFERENCES users(id),
    data JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE emergency_alerts (
    emergency_id UUID REFERENCES emergencies(id) ON DELETE CASCADE,
    alert_id UUID REFERENCES alerts(id) ON DELETE CASCADE,
    linked_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (emergency_id, alert_id)
);

CREATE INDEX idx_emergencies_status ON emergencies(status);
CREATE INDEX idx_emergencies_pipeline ON emergencies(pipeline_id);
CREATE INDEX idx_emergency_personnel_emergency ON emergency_personnel(emergency_id);
CREATE INDEX idx_emergency_events_emergency ON emergency_events(emergency_id);

-- ============================================================
-- 12. 智能处置建议
-- ============================================================

CREATE TYPE suggestion_status AS ENUM ('pending', 'accepted', 'rejected', 'executed', 'expired');
CREATE TYPE suggestion_priority AS ENUM ('critical', 'high', 'medium', 'low');

CREATE TABLE disposal_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    conditions JSONB NOT NULL,
    actions JSONB NOT NULL,
    priority suggestion_priority NOT NULL DEFAULT 'medium',
    enabled BOOLEAN DEFAULT true,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE disposal_suggestions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    alert_id UUID NOT NULL REFERENCES alerts(id),
    emergency_id UUID REFERENCES emergencies(id),
    rule_id UUID REFERENCES disposal_rules(id),
    priority suggestion_priority NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    recommended_actions JSONB NOT NULL,
    context JSONB DEFAULT '{}',
    historical_references JSONB DEFAULT '[]',
    status suggestion_status NOT NULL DEFAULT 'pending',
    accepted_by UUID REFERENCES users(id),
    accepted_at TIMESTAMPTZ,
    execution_result JSONB,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE incident_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    alert_type VARCHAR(100) NOT NULL,
    sensor_type VARCHAR(100),
    pipeline_id UUID REFERENCES pipelines(id),
    description TEXT,
    resolution TEXT,
    resolution_actions JSONB DEFAULT '[]',
    response_time_minutes INT,
    severity VARCHAR(50),
    occurred_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    tags JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_disposal_suggestions_alert ON disposal_suggestions(alert_id);
CREATE INDEX idx_disposal_suggestions_status ON disposal_suggestions(status);
CREATE INDEX idx_incident_history_type ON incident_history(alert_type, sensor_type);
CREATE INDEX idx_disposal_rules_enabled ON disposal_rules(enabled);

-- ============================================================
-- 13. 移动巡检记录
-- ============================================================

CREATE TYPE sync_status AS ENUM ('pending', 'synced', 'conflict', 'failed');

CREATE TABLE mobile_inspection_records (
    id UUID PRIMARY KEY,
    inspection_id UUID REFERENCES inspections(id),
    user_id UUID NOT NULL REFERENCES users(id),
    checkpoint_index INT,
    checkpoint_name VARCHAR(255),
    position JSONB,
    position_3d JSONB,
    notes TEXT,
    status VARCHAR(50) DEFAULT 'normal' CHECK (status IN ('normal', 'issue_found', 'critical')),
    recorded_at TIMESTAMPTZ NOT NULL,
    synced_at TIMESTAMPTZ,
    sync_status sync_status NOT NULL DEFAULT 'pending',
    device_info JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE mobile_inspection_photos (
    id UUID PRIMARY KEY,
    record_id UUID NOT NULL REFERENCES mobile_inspection_records(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes INT,
    storage_path VARCHAR(500),
    caption TEXT,
    taken_at TIMESTAMPTZ,
    sync_status sync_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_mobile_records_inspection ON mobile_inspection_records(inspection_id);
CREATE INDEX idx_mobile_records_user ON mobile_inspection_records(user_id);
CREATE INDEX idx_mobile_records_sync ON mobile_inspection_records(sync_status);
CREATE INDEX idx_mobile_photos_record ON mobile_inspection_photos(record_id);

-- ============================================================
-- 14. 事件报告
-- ============================================================

CREATE TYPE report_status AS ENUM ('draft', 'review', 'final', 'archived');

CREATE TABLE event_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    emergency_id UUID REFERENCES emergencies(id),
    status report_status NOT NULL DEFAULT 'draft',
    summary TEXT,
    timeline JSONB DEFAULT '[]',
    affected_pipelines JSONB DEFAULT '[]',
    affected_sensors JSONB DEFAULT '[]',
    personnel_involved JSONB DEFAULT '[]',
    metrics JSONB DEFAULT '{}',
    root_cause TEXT,
    recommendations TEXT,
    lessons_learned TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    reviewed_by UUID REFERENCES users(id),
    finalized_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE report_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_id UUID NOT NULL REFERENCES event_reports(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_event_reports_emergency ON event_reports(emergency_id);
CREATE INDEX idx_event_reports_status ON event_reports(status);
CREATE INDEX idx_report_attachments_report ON report_attachments(report_id);

-- ============================================================
-- 15. 新功能权限
-- ============================================================

INSERT INTO permissions (id, resource, action, description) VALUES
    ('b0000000-0000-0000-0000-000000000013', 'emergency', 'read', '查看应急态势'),
    ('b0000000-0000-0000-0000-000000000014', 'emergency', 'write', '管理应急事件'),
    ('b0000000-0000-0000-0000-000000000015', 'disposal', 'read', '查看处置建议'),
    ('b0000000-0000-0000-0000-000000000016', 'disposal', 'write', '执行处置操作'),
    ('b0000000-0000-0000-0000-000000000017', 'mobile_inspection', 'read', '查看移动巡检'),
    ('b0000000-0000-0000-0000-000000000018', 'mobile_inspection', 'write', '移动巡检记录'),
    ('b0000000-0000-0000-0000-000000000019', 'event_report', 'read', '查看事件报告'),
    ('b0000000-0000-0000-0000-000000000020', 'event_report', 'write', '编辑事件报告');

-- admin获取新权限
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'a0000000-0000-0000-0000-000000000001', id FROM permissions WHERE id IN (
    'b0000000-0000-0000-0000-000000000013','b0000000-0000-0000-0000-000000000014',
    'b0000000-0000-0000-0000-000000000015','b0000000-0000-0000-0000-000000000016',
    'b0000000-0000-0000-0000-000000000017','b0000000-0000-0000-0000-000000000018',
    'b0000000-0000-0000-0000-000000000019','b0000000-0000-0000-0000-000000000020'
);

-- operator获取处置+移动巡检权限
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000013'),
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000015'),
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000016'),
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000017'),
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000018'),
    ('a0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000019');

-- inspector获取应急查看+移动巡检+报告查看权限
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000013'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000017'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000018'),
    ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000019');
