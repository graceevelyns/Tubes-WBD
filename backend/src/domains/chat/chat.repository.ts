import { Pool } from 'pg';
import {ChatRoom, ChatMessage, ChatRoomWithDetails, SendMessageInput} from './chat.types';

function generateRoomId(storeId: number, buyerId: number) {
  return `${storeId}_${buyerId}`;
}

export class ChatRepository {
  constructor(private db: Pool) {}

  async createChatRoom(storeId: number, buyerId: number): Promise<ChatRoom> {
    const query = `
      INSERT INTO chat_room (store_id, buyer_id, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (store_id, buyer_id) DO UPDATE 
      SET is_deleted = FALSE, updated_at = NOW()
      RETURNING *
    `;

    const result = await this.db.query(query, [storeId, buyerId]);
    return result.rows[0] as ChatRoom;
  }

  async getChatsForBuyer(buyerId: number): Promise<ChatRoomWithDetails[]> {
    const query = `
      SELECT
        cr.*,
        s.store_name,
        s.store_logo_path,
        u.name as buyer_name,
        (SELECT content FROM chat_messages cm
         WHERE cm.store_id = cr.store_id AND cm.buyer_id = cr.buyer_id
         ORDER BY cm.created_at DESC LIMIT 1) as last_message_content,
        (SELECT count(*)::int FROM chat_messages cm
         WHERE cm.store_id = cr.store_id AND cm.buyer_id = cr.buyer_id
           AND cm.is_read = FALSE
           AND cm.sender_id != $1) as unread_count
      FROM chat_room cr
      JOIN store s ON cr.store_id = s.store_id
      JOIN users u ON cr.buyer_id = u.user_id
      WHERE cr.buyer_id = $1 AND cr.is_deleted = FALSE
      ORDER BY cr.updated_at DESC
    `;

    const result = await this.db.query(query, [buyerId]);

    return result.rows.map(row => ({
      id: generateRoomId(row.store_id, row.buyer_id),
      store_id: row.store_id,
      buyer_id: row.buyer_id,
      last_message_at: row.last_message_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      is_deleted: row.is_deleted,
      partner_name: row.store_name,
      buyer_name: row.buyer_name,
      seller_name: row.store_name,
      partner_image_path: row.store_logo_path || null,
      last_message_content: row.last_message_content,
      unread_count: row.unread_count || 0
    }));
  }

  async getChatsForStore(storeId: number): Promise<ChatRoomWithDetails[]> {
    const query = `
      SELECT
        cr.*,
        u.name as buyer_name,
        s.store_name,
        s.store_logo_path,
        (SELECT content FROM chat_messages cm
         WHERE cm.store_id = cr.store_id AND cm.buyer_id = cr.buyer_id
         ORDER BY cm.created_at DESC LIMIT 1) as last_message_content,
        (SELECT count(*)::int FROM chat_messages cm
         WHERE cm.store_id = cr.store_id AND cm.buyer_id = cr.buyer_id
           AND cm.is_read = FALSE
           AND cm.sender_id = cr.buyer_id) as unread_count
      FROM chat_room cr
      JOIN users u ON cr.buyer_id = u.user_id
      JOIN store s ON cr.store_id = s.store_id
      WHERE cr.store_id = $1 AND cr.is_deleted = FALSE
      ORDER BY cr.updated_at DESC
    `;

    const result = await this.db.query(query, [storeId]);

    return result.rows.map(row => ({
      id: generateRoomId(row.store_id, row.buyer_id),
      store_id: row.store_id,
      buyer_id: row.buyer_id,
      last_message_at: row.last_message_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      is_deleted: row.is_deleted,
      partner_name: row.buyer_name,
      buyer_name: row.buyer_name,
      seller_name: row.store_name,
      partner_image_path: null, // Buyers don't have profile pictures
      last_message_content: row.last_message_content,
      unread_count: row.unread_count || 0
    }));
  }

  async getMessages(storeId: number, buyerId: number, limit = 50, offset = 0): Promise<ChatMessage[]> {
    const countQuery = `
      SELECT COUNT(*) as total
      FROM chat_messages
      WHERE store_id = $1 AND buyer_id = $2 AND is_deleted = FALSE
    `;
    const countResult = await this.db.query(countQuery, [storeId, buyerId]);
    const totalMessages = parseInt(countResult.rows[0].total);

    const actualOffset = Math.max(0, totalMessages - limit - offset);

    const query = `
      SELECT *
      FROM chat_messages
      WHERE store_id = $1 AND buyer_id = $2 AND is_deleted = FALSE
      ORDER BY created_at ASC
      LIMIT $3 OFFSET $4
    `;
    const roomId = generateRoomId(storeId, buyerId);
    const result = await this.db.query(query, [storeId, buyerId, limit, actualOffset]);
    return result.rows.map(row => ({
      message_id: row.message_id,
      room_id: roomId,
      store_id: row.store_id,
      buyer_id: row.buyer_id,
      sender_id: row.sender_id,
      message_type: row.message_type,
      content: row.content,
      product_id: row.product_id,
      is_read: row.is_read,
      created_at: row.created_at,
      is_deleted: row.is_deleted,
    }));
  }

  async sendMessage(
    storeId: number, 
    buyerId: number, 
    senderId: number, 
    input: SendMessageInput
  ): Promise<ChatMessage> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      const insertMsgQuery = `
        INSERT INTO chat_messages 
          (store_id, buyer_id, sender_id, message_type, content, product_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      
      const msgValues = [
        storeId, 
        buyerId, 
        senderId, 
        input.message_type,
        input.content, 
        input.product_id || null
      ];

      const msgResult = await client.query(insertMsgQuery, msgValues);
      const newMsg = msgResult.rows[0];

      const updateRoomQuery = `
        UPDATE chat_room
        SET last_message_at = $1, updated_at = NOW()
        WHERE store_id = $2 AND buyer_id = $3
      `;
      await client.query(updateRoomQuery, [newMsg.created_at, storeId, buyerId]);

      await client.query('COMMIT');

      return newMsg as ChatMessage;

    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async markMessagesAsRead(storeId: number, buyerId: number, readerId: number) {
    const query = `
      UPDATE chat_messages
      SET is_read = TRUE
      WHERE store_id = $1 
        AND buyer_id = $2 
        AND sender_id != $3 -- Tandai pesan yang BUKAN dikirim diri sendiri
        AND is_read = FALSE
    `;
    await this.db.query(query, [storeId, buyerId, readerId]);
  }
  
  async getStoreIdByUserId(userId: number): Promise<number | null> {
    const query = `
      SELECT store_id 
      FROM store 
      WHERE user_id = $1 
      LIMIT 1
    `;

    const result = await this.db.query(query, [userId]);
    if (result.rows.length === 0) return null;
    return result.rows[0].store_id;
  }
}