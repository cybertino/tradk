import {
  PinpointSMSVoiceV2Client,
  SendTextMessageCommand,
  type PinpointSMSVoiceV2ClientConfig,
} from '@aws-sdk/client-pinpoint-sms-voice-v2';
import type { SmsTransport } from '@tradk/sms';

/**
 * The AWS client's own options. Without `region` and `credentials` it finds
 * them itself: in the environment, `~/.aws`, or the server's role, which needs
 * to be allowed `sms-voice:SendTextMessage`.
 */
export interface AwsSmsOptions extends PinpointSMSVoiceV2ClientConfig {
  /** AWS checks the SMS, but doesn't send it or charge for it. */
  dryRun?: boolean;
  /** One of the service's configuration sets, e.g. to get events about deliveries. */
  configurationSet?: string;
}

/**
 * Sends SMS with AWS End User Messaging:
 *
 *   createTexter({ transport: useAwsSms({ region: 'ap-southeast-2' }), ... })
 *
 * They're sent as transactional, e.g. about orders: not for advertising.
 */
export function useAwsSms({
  dryRun = false,
  configurationSet,
  ...config
}: AwsSmsOptions = {}): SmsTransport {
  const client = new PinpointSMSVoiceV2Client(config);

  return {
    name: dryRun ? 'aws, dry run' : 'aws',

    async send({ from, to, text }) {
      const { MessageId } = await client.send(
        new SendTextMessageCommand({
          OriginationIdentity: from,
          DestinationPhoneNumber: to,
          MessageBody: text,
          MessageType: 'TRANSACTIONAL',
          ConfigurationSetName: configurationSet,
          DryRun: dryRun,
        }),
      );

      return { providerId: MessageId, dryRun };
    },
  };
}
