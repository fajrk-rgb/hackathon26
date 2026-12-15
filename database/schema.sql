CREATE TABLE IF NOT EXISTS users (
 id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('PATIENT','RECEPTION')),
 context jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS doctors (
 id text PRIMARY KEY, name text NOT NULL, specialty text NOT NULL,
 days int[] NOT NULL, opens int NOT NULL, closes int NOT NULL CHECK(closes > opens)
);
-- Appointment times are clinic wall time. Audit and expiry times are real instants.
CREATE TABLE IF NOT EXISTS appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id text NOT NULL REFERENCES users,
 doctor_id text NOT NULL REFERENCES doctors, start_at timestamp NOT NULL,
 status text NOT NULL DEFAULT 'BOOKED' CHECK(status IN ('BOOKED','CANCELLED')),
 reason text, version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(extract(minute from start_at) in (0,30) AND extract(second from start_at)=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS unique_active_appointment ON appointments(doctor_id,start_at) WHERE status='BOOKED';
CREATE INDEX IF NOT EXISTS patient_visits ON appointments(patient_id,start_at);
CREATE TABLE IF NOT EXISTS messages(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id text NOT NULL REFERENCES users,
 role text NOT NULL, body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_index ON messages(user_id,id);
CREATE TABLE IF NOT EXISTS pending_actions (
 id uuid PRIMARY KEY, user_id text NOT NULL REFERENCES users, appointment_id uuid REFERENCES appointments,
 proposal jsonb NOT NULL, status text NOT NULL DEFAULT 'pending',
 expires_at timestamptz NOT NULL DEFAULT now()+interval '10 minutes'
);
CREATE UNIQUE INDEX IF NOT EXISTS current_proposal ON pending_actions(user_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS change_logs(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, appointment_id uuid NOT NULL REFERENCES appointments,
 patient_id text NOT NULL REFERENCES users, doctor_id text NOT NULL REFERENCES doctors, action text NOT NULL,
 old_start timestamp, new_start timestamp, performed_by text NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS initialization (name text PRIMARY KEY);
