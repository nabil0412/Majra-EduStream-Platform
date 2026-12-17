-- Preserve the existing profile API's optional notification settings.
-- Email delivery still additionally requires per-educator opt-in and confirmation.
ALTER TABLE users ADD COLUMN notification_preferences JSONB NOT NULL
    DEFAULT '{"emailNotifications":true,"streamStarted":true,"streamScheduled":false}'::jsonb
    CHECK (
        jsonb_typeof(notification_preferences) = 'object'
        AND notification_preferences ?& ARRAY['emailNotifications', 'streamStarted', 'streamScheduled']
        AND jsonb_typeof(notification_preferences -> 'emailNotifications') = 'boolean'
        AND jsonb_typeof(notification_preferences -> 'streamStarted') = 'boolean'
        AND jsonb_typeof(notification_preferences -> 'streamScheduled') = 'boolean'
    );
