/* Builds the raw email Gmail sends. Nodemailer's composer handles encoding (UTF-8 subjects,
   line lengths, multipart) correctly, which is easy to get subtly wrong by hand. */
import MailComposer from 'nodemailer/lib/mail-composer/index.js';

export interface Outgoing {
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;   // Message-ID of the message being answered
  references?: string;  // chain of Message-IDs in the thread
}

const textToHtml = (text: string) =>
  '<div dir="ltr">' + text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .split(/\n/).join('<br>') + '</div>';

export async function buildRaw(mail: Outgoing): Promise<string> {
  const composer = new MailComposer({
    from: mail.fromName ? {name: mail.fromName, address: mail.from} : mail.from,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: textToHtml(mail.text),
    inReplyTo: mail.inReplyTo || undefined,
    references: mail.references || undefined
  });
  const buffer: Buffer = await new Promise((resolve, reject) =>
    composer.compile().build((err: Error | null, out: Buffer) => (err ? reject(err) : resolve(out))));
  return buffer.toString('base64url');
}

export const isEmail = (v: string) => /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i.test(v.trim());
