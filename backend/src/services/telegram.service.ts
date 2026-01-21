import { TelegramClient, Api } from 'telegram';
import { StringSession } from 'telegram/sessions/index.js';
import { config } from '../config/index.js';
import * as fs from 'fs';
import bigInt from 'big-integer';
import { progressService } from './progress.service.js';

const SESSION_FILE = `${process.cwd()}/.telegram-session`;
const TWENTY_MB = 20 * 1024 * 1024;

class TelegramService {
  private client: TelegramClient | null = null;
  private channelId: string;
  private channelEntity: Api.TypeInputPeer | null = null;

  constructor() {
    this.channelId = config.telegram.channelId;
  }

  async initialize() {
    let sessionString = '';
    if (fs.existsSync(SESSION_FILE)) {
      sessionString = fs.readFileSync(SESSION_FILE, 'utf-8');
    }

    const session = new StringSession(sessionString);

    this.client = new TelegramClient(
      session,
      config.telegram.apiId,
      config.telegram.apiHash,
      {
        connectionRetries: 5,
      }
    );

    await this.client.start({
      botAuthToken: config.telegram.botToken,
    });

    const newSession = this.client.session.save() as unknown as string;
    fs.writeFileSync(SESSION_FILE, newSession);

    const me = await this.client.getMe();
    console.log(`Telegram MTProto connected: @${(me as Api.User).username}`);

    // Pre-resolve the channel entity
    try {
      this.channelEntity = await this.client.getInputEntity(this.channelId);
      console.log(`Channel entity resolved: ${this.channelId}`);
    } catch (error) {
      console.error(`Failed to resolve channel entity:`, error);
      throw error;
    }
  }

  private async sendFileToTelegram(
    buffer: Buffer,
    filename: string,
    caption: string,
    uploadId?: string
  ): Promise<Api.Message> {
    if (!this.client) throw new Error('Telegram client not initialized');

    console.log(`[TG] Uploading file: ${filename}, size: ${buffer.length} bytes`);

    if (!this.channelEntity) {
      throw new Error('Channel entity not resolved');
    }

    const onProgress = (progress: number) => {
      const pct = Math.round(progress * 100);
      console.log(`[TG] Upload progress: ${pct}%`);
      if (uploadId) {
        progressService.updateProgress(uploadId, 'telegram', pct);
      }
    };

    try {
      // For files > 20MB, gramjs needs a file path to stream
      if (buffer.length > TWENTY_MB) {
        const tempPath = `/tmp/tg_upload_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        fs.writeFileSync(tempPath, buffer);
        console.log(`[TG] Large file, using temp path: ${tempPath}`);

        try {
          const result = await this.client.sendFile(this.channelEntity, {
            file: tempPath,
            caption,
            forceDocument: true,
            attributes: [new Api.DocumentAttributeFilename({ fileName: filename })],
            progressCallback: onProgress,
          });
          console.log(`[TG] Upload success! Message ID: ${result.id}`);
          if (uploadId) {
            progressService.complete(uploadId, 'telegram');
          }
          return result as Api.Message;
        } finally {
          if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
          }
        }
      } else {
        // For small files, use buffer directly
        console.log(`[TG] Small file, using buffer directly`);
        const result = await this.client.sendFile(this.channelEntity, {
          file: buffer,
          caption,
          forceDocument: true,
          attributes: [new Api.DocumentAttributeFilename({ fileName: filename })],
          progressCallback: onProgress,
        });
        console.log(`[TG] Upload success! Message ID: ${result.id}`);
        if (uploadId) {
          progressService.complete(uploadId, 'telegram');
        }
        return result as Api.Message;
      }
    } catch (error) {
      console.error(`[TG] Upload failed:`, error);
      if (uploadId) {
        progressService.error(uploadId, 'telegram', String(error));
      }
      throw error;
    }
  }

  async uploadFile(
    buffer: Buffer,
    filename: string,
    uploadId?: string
  ): Promise<{ messageId: number; fileId: string }> {
    const message = await this.sendFileToTelegram(buffer, filename, filename, uploadId);

    const document = message.media as Api.MessageMediaDocument;
    const doc = document.document as Api.Document;

    return {
      messageId: message.id,
      fileId: `${doc.id}:${doc.accessHash}:${doc.fileReference.toString('hex')}`,
    };
  }

  async uploadChunk(
    buffer: Buffer,
    fileId: string,
    chunkIndex: number,
    totalChunks: number,
    uploadId?: string
  ): Promise<{ messageId: number; telegramFileId: string }> {
    const chunkNum = chunkIndex + 1;
    const filename = `${fileId}_chunk_${chunkNum}_of_${totalChunks}`;
    const caption = `Chunk ${chunkNum}/${totalChunks} of file ${fileId}`;

    const message = await this.sendFileToTelegram(buffer, filename, caption, uploadId);

    const document = message.media as Api.MessageMediaDocument;
    const doc = document.document as Api.Document;

    return {
      messageId: message.id,
      telegramFileId: `${doc.id}:${doc.accessHash}:${doc.fileReference.toString('hex')}`,
    };
  }

  async downloadFile(
    fileId: string,
    onProgress?: (downloaded: number, total: number) => void
  ): Promise<Buffer> {
    if (!this.client) throw new Error('Telegram client not initialized');

    const [id, accessHash, fileRefHex] = fileId.split(':');

    const inputDocument = new Api.InputDocumentFileLocation({
      id: bigInt(id),
      accessHash: bigInt(accessHash),
      fileReference: Buffer.from(fileRefHex, 'hex'),
      thumbSize: '',
    });

    const result = await this.client.downloadFile(inputDocument, {
      dcId: undefined,
      progressCallback: onProgress ? (downloaded: bigInt.BigInteger, total: bigInt.BigInteger) => {
        onProgress(Number(downloaded), Number(total));
      } : undefined,
    });

    return Buffer.from(result as Buffer);
  }

  async deleteMessage(messageId: number): Promise<boolean> {
    if (!this.client) throw new Error('Telegram client not initialized');
    if (!this.channelEntity) throw new Error('Channel entity not resolved');

    try {
      await this.client.deleteMessages(this.channelEntity, [messageId], {
        revoke: true,
      });
      return true;
    } catch (error) {
      console.error(`Failed to delete message ${messageId}:`, error);
      return false;
    }
  }
}

export const telegramService = new TelegramService();
