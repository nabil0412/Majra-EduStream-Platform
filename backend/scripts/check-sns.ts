import assert from 'node:assert/strict';
import * as sns from '../src/services/sns.service';

// Checks the SNS email code with a fake SNS client. It never contacts AWS and
// needs no database.

type Sent = { type: string; input: any };
const sent: Sent[] = [];
let subscriptions: Array<{ Endpoint: string; SubscriptionArn: string }> = [];

sns.setSnsClientForTests({
  send: async (command: any) => {
    const type = command.constructor.name;
    sent.push({ type, input: command.input });
    if (type === 'CreateTopicCommand') return { TopicArn: `arn:aws:sns:us-east-1:111111111111:${command.input.Name}` };
    if (type === 'ListSubscriptionsByTopicCommand') {
      // Return the list in two pages to check that paging works.
      return command.input.NextToken
        ? { Subscriptions: subscriptions.slice(1) }
        : { Subscriptions: subscriptions.slice(0, 1), NextToken: 'page2' };
    }
    return {};
  },
} as any);

const types = () => sent.map((s) => s.type);

async function main() {
  const educator = '11111111-1111-4111-8111-111111111111';
  const student = { email: 'student@example.com', notificationPreferences: { emailNotifications: true, streamStarted: true } };

  // 1. Switched off: nothing is sent.
  delete process.env.SNS_ALERTS_ENABLED;
  await sns.subscribeFollower(educator, student);
  await sns.unsubscribeFollower(educator, student);
  await sns.publishStreamStarted(educator, 'x', 'y');
  assert.equal(sent.length, 0, 'nothing may be sent while SNS is off');

  process.env.SNS_ALERTS_ENABLED = 'true';

  // 2. Following creates the educator topic, then subscribes the email.
  await sns.subscribeFollower(educator, student);
  assert.deepEqual(types(), ['CreateTopicCommand', 'SubscribeCommand']);
  assert.equal(sent[0].input.Name, `majra-educator-${educator}`);
  assert.equal(sent[1].input.Protocol, 'email');
  assert.equal(sent[1].input.Endpoint, 'student@example.com');
  assert.match(sent[1].input.TopicArn, new RegExp(`:majra-educator-${educator}$`));

  // 3. The topic address is remembered, so a second follow does not create it again.
  sent.length = 0;
  await sns.subscribeFollower(educator, student);
  assert.deepEqual(types(), ['SubscribeCommand']);

  // 4. Students who turned email or stream alerts off are not subscribed.
  sent.length = 0;
  await sns.subscribeFollower(educator, { email: 'a@example.com', notificationPreferences: { emailNotifications: false, streamStarted: true } });
  await sns.subscribeFollower(educator, { email: 'b@example.com', notificationPreferences: { emailNotifications: true, streamStarted: false } });
  assert.equal(sent.length, 0);

  // 5. Unfollowing removes only the right, confirmed subscription, across pages.
  sent.length = 0;
  subscriptions = [
    { Endpoint: 'other@example.com', SubscriptionArn: 'arn:aws:sns:us-east-1:1:t:aaa' },
    { Endpoint: 'student@example.com', SubscriptionArn: 'arn:aws:sns:us-east-1:1:t:bbb' },
  ];
  await sns.unsubscribeFollower(educator, student);
  const unsubs = sent.filter((s) => s.type === 'UnsubscribeCommand');
  assert.equal(unsubs.length, 1);
  assert.equal(unsubs[0].input.SubscriptionArn, 'arn:aws:sns:us-east-1:1:t:bbb');
  assert.equal(sent.filter((s) => s.type === 'ListSubscriptionsByTopicCommand').length, 2, 'both pages are read');

  // 6. A subscription still waiting for the confirmation click is skipped.
  sent.length = 0;
  subscriptions = [{ Endpoint: 'student@example.com', SubscriptionArn: 'PendingConfirmation' }, { Endpoint: 'x@example.com', SubscriptionArn: 'arn:aws:sns:us-east-1:1:t:ccc' }];
  await sns.unsubscribeFollower(educator, student);
  assert.equal(sent.filter((s) => s.type === 'UnsubscribeCommand').length, 0);

  // 7. Going live publishes one message, with a cleaned-up subject.
  sent.length = 0;
  await sns.publishStreamStarted(educator, 'Dr. Omar \u2014 is live\n', 'Dr. Omar just started streaming: "Maths"');
  const publish = sent.find((s) => s.type === 'PublishCommand');
  assert.ok(publish, 'a message is published');
  assert.equal(publish.input.Subject, 'Dr. Omar  is live');
  assert.equal(publish.input.Message, 'Dr. Omar just started streaming: "Maths"');
  sent.length = 0;
  await sns.publishStreamStarted(educator, '\u0645\u062d\u0645\u062f', 'msg');
  assert.equal(sent.find((s) => s.type === 'PublishCommand')?.input.Subject, 'A stream is live', 'empty subject falls back');
  sent.length = 0;
  await sns.publishStreamStarted(educator, 'x'.repeat(150), 'msg');
  assert.equal(sent.find((s) => s.type === 'PublishCommand')?.input.Subject.length, 100);

  // 8. AWS errors never escape, so following and going live cannot fail because of SNS.
  sns.setSnsClientForTests({ send: async () => { throw new Error('AWS is down'); } } as any);
  const warn = console.warn; console.warn = () => {};
  try {
    await sns.subscribeFollower(educator, student);
    await sns.unsubscribeFollower(educator, student);
    await sns.publishStreamStarted(educator, 's', 'm');
  } finally { console.warn = warn; }

  console.log('Passed SNS email checks: off by default, topic per educator, preferences, paging, pending subscriptions, subject cleaning, and swallowed AWS errors.');
}

main().catch((err) => { console.error(err); process.exit(1); });
