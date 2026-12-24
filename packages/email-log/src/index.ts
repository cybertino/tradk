import { emailLog } from './emailLog.js';

export { emailLog, type EmailLogOptions } from './emailLog.js';
export type { ListSentEmailsQuery } from './actions/listSentEmails.js';
export type { KeepEntries } from './internal/removeExpired.js';
export {
  EmailContents,
  EmailFailures,
  SentEmails,
  type EmailStatus,
  type FailureStage,
  type MissingReason,
} from './tables/index.js';

/** With the defaults, e.g. for `tradk migration generate`. */
export default emailLog();
