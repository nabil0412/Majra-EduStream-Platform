-- Six application tables. Run through npm run db:migrate (transactional).
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    email TEXT NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
    password_hash TEXT NOT NULL CHECK (password_hash <> ''),
    role TEXT NOT NULL CHECK (role IN ('student', 'educator')),
    avatar TEXT,
    interests TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE educator_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio TEXT,
    subject TEXT,
    cover TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE streams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    educator_id UUID NOT NULL REFERENCES educator_profiles(user_id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (btrim(title) <> ''),
    description TEXT,
    thumbnail TEXT,
    topics TEXT[] NOT NULL DEFAULT '{}',
    scheduled_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled'
        CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    call_id TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status NOT IN ('live', 'completed') OR started_at IS NOT NULL),
    CHECK (status <> 'completed' OR ended_at IS NOT NULL),
    CHECK (ended_at IS NULL OR (started_at IS NOT NULL AND ended_at >= started_at))
);

CREATE TABLE follows (
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    educator_id UUID NOT NULL REFERENCES educator_profiles(user_id) ON DELETE CASCADE,
    email_alerts_enabled BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (student_id, educator_id)
);

CREATE TABLE stream_viewers (
    stream_id UUID NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    first_joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (stream_id, student_id)
);

-- Notifications are only generated when an educator goes live.
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stream_id UUID NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (btrim(title) <> ''),
    message TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (recipient_id, stream_id)
);

CREATE INDEX streams_educator_schedule_idx ON streams (educator_id, scheduled_at DESC);
CREATE INDEX streams_upcoming_idx ON streams (scheduled_at) WHERE status = 'scheduled';
CREATE INDEX follows_educator_idx ON follows (educator_id, created_at DESC);
CREATE INDEX stream_viewers_student_idx ON stream_viewers (student_id);
CREATE INDEX notifications_recipient_idx ON notifications (recipient_id, created_at DESC);
CREATE INDEX notifications_stream_idx ON notifications (stream_id);

CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER educator_profiles_updated_at BEFORE UPDATE ON educator_profiles
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER streams_updated_at BEFORE UPDATE ON streams
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Keep role checks in the database, including direct SQL inserts.
CREATE FUNCTION require_account_role() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    account_id UUID := (to_jsonb(NEW) ->> TG_ARGV[0])::uuid;
BEGIN
    PERFORM 1 FROM users WHERE id = account_id AND role = TG_ARGV[1] FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION '% must reference an account with role %', TG_ARGV[0], TG_ARGV[1]
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER educator_profile_role BEFORE INSERT OR UPDATE ON educator_profiles
    FOR EACH ROW EXECUTE FUNCTION require_account_role('user_id', 'educator');
CREATE TRIGGER follow_student_role BEFORE INSERT OR UPDATE ON follows
    FOR EACH ROW EXECUTE FUNCTION require_account_role('student_id', 'student');
CREATE TRIGGER viewer_student_role BEFORE INSERT OR UPDATE ON stream_viewers
    FOR EACH ROW EXECUTE FUNCTION require_account_role('student_id', 'student');
CREATE TRIGGER notification_student_role BEFORE INSERT OR UPDATE ON notifications
    FOR EACH ROW EXECUTE FUNCTION require_account_role('recipient_id', 'student');

CREATE FUNCTION keep_account_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Account roles cannot be changed' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER users_keep_role BEFORE UPDATE OF role ON users
    FOR EACH ROW EXECUTE FUNCTION keep_account_role();
