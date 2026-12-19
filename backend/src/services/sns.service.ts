import {
  CreateTopicCommand,
  ListSubscriptionsByTopicCommand,
  PublishCommand,
  SNSClient,
  SubscribeCommand,
  UnsubscribeCommand,
} from '@aws-sdk/client-sns';

// Email alerts through Amazon SNS.
//
// Each educator gets their own SNS topic. A student's email is subscribed to the
// topics of the educators they follow, so an alert reaches only that educator's
// followers. SNS emails each new subscriber a confirmation link, and nothing is
// sent until they click it.
//
// Everything here is best-effort. A problem with SNS is logged and never stops
// following, unfollowing or going live. It is also switched off unless
// SNS_ALERTS_ENABLED=true, so the app behaves as before when SNS is not set up.
//
// Login to AWS comes from the server's IAM role (LabRole), so no keys are needed.

type SnsSender = Pick<SNSClient, 'send'>;

export interface EmailRecipient {
  email: string;
  notificationPreferences?: { emailNotifications?: boolean; streamStarted?: boolean };
}

export const isSnsEnabled = (): boolean => process.env.SNS_ALERTS_ENABLED === 'true';

let client: SnsSender | null = null;
const topicArns = new Map<string, string>();

const getClient = (): SnsSender => {
  client ??= new SNSClient({ region: process.env.AWS_REGION || 'us-east-1' });
  return client;
};

/** Lets tests swap in a fake client and clears the saved topic addresses. */
export const setSnsClientForTests = (fake: SnsSender | null): void => {
  client = fake;
  topicArns.clear();
};

const wantsStreamEmails = (recipient: EmailRecipient): boolean => {
  const prefs = recipient.notificationPreferences;
  return prefs?.emailNotifications !== false && prefs?.streamStarted !== false;
};

// CreateTopic can be called again for a name that exists and returns the same
// topic, so we do not need to store topic addresses in the database.
const getTopicArn = async (educatorId: string): Promise<string> => {
  const saved = topicArns.get(educatorId);
  if (saved) return saved;
  const name = `${process.env.SNS_TOPIC_PREFIX || 'majra-educator-'}${educatorId}`;
  const result = await getClient().send(new CreateTopicCommand({ Name: name }));
  if (!result.TopicArn) throw new Error('SNS did not return a topic address');
  topicArns.set(educatorId, result.TopicArn);
  return result.TopicArn;
};

/** Called when a student follows an educator. SNS sends them a confirmation email. */
export const subscribeFollower = async (educatorId: string, student: EmailRecipient): Promise<void> => {
  if (!isSnsEnabled() || !wantsStreamEmails(student)) return;
  try {
    const TopicArn = await getTopicArn(educatorId);
    await getClient().send(new SubscribeCommand({ TopicArn, Protocol: 'email', Endpoint: student.email }));
  } catch (err) {
    console.warn('[SNS] subscribeFollower failed:', err);
  }
};

/** Called when a student unfollows. Removes their email from that educator's topic. */
export const unsubscribeFollower = async (educatorId: string, student: EmailRecipient): Promise<void> => {
  if (!isSnsEnabled()) return;
  try {
    const TopicArn = await getTopicArn(educatorId);
    let NextToken: string | undefined;
    do {
      const page = await getClient().send(new ListSubscriptionsByTopicCommand({ TopicArn, NextToken }));
      for (const sub of page.Subscriptions ?? []) {
        // A subscription that was never confirmed has no real address yet and
        // cannot be removed. SNS deletes it by itself after three days.
        if (sub.Endpoint === student.email && sub.SubscriptionArn?.startsWith('arn:')) {
          await getClient().send(new UnsubscribeCommand({ SubscriptionArn: sub.SubscriptionArn }));
        }
      }
      NextToken = page.NextToken;
    } while (NextToken);
  } catch (err) {
    console.warn('[SNS] unsubscribeFollower failed:', err);
  }
};

// SNS email subjects must be plain ASCII on one line, at most 100 characters.
const cleanSubject = (subject: string): string =>
  subject.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 100) || 'A stream is live';

/** Called when an educator goes live. Emails everyone who confirmed their subscription. */
export const publishStreamStarted = async (educatorId: string, subject: string, message: string): Promise<void> => {
  if (!isSnsEnabled()) return;
  try {
    const TopicArn = await getTopicArn(educatorId);
    await getClient().send(new PublishCommand({ TopicArn, Subject: cleanSubject(subject), Message: message }));
  } catch (err) {
    console.warn('[SNS] publishStreamStarted failed:', err);
  }
};
