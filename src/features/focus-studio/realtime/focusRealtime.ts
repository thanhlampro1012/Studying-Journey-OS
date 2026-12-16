/**
 * Realtime Pomodoro: nối Focus Dock của mọi thiết bị cùng tài khoản qua Supabase Realtime Broadcast.
 *
 * TẠI SAO Broadcast (không phải ghi bảng + Postgres Changes): trạng thái đồng hồ là dữ liệu "sống",
 * chỉ có nghĩa khi có máy đang mở; không cần lưu vào DB. Broadcast gửi thẳng qua WebSocket, không tốn
 * một lần ghi DB mỗi cú bấm. Kênh là PRIVATE `focus:<userId>`: policy RLS trên `realtime.messages`
 * (database/005) chỉ cho đúng chủ tài khoản nghe và gửi trên kênh của mình.
 *
 * `state` báo thay đổi. `hello` mang bản gần nhất khi nối lại để hai máy so sánh rev,
 * kể cả khi một máy đã hủy phiên trong lúc máy kia mất mạng.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { FocusSyncMessageSchema, type FocusSyncMessage } from '../lib/focusSync'
import { focusSnapshot, setFocusBroadcaster, useFocusStore } from '../focusStore'

export type FocusEvent = 'state' | 'hello'

/** Đường truyền tối thiểu (Supabase ở app thật, bản giả trong unit test). */
export interface FocusTransport {
  send: (event: FocusEvent, payload: unknown) => void
  /** Đăng ký nhận tin; `onReady` gọi mỗi lần (tái) kết nối thành công. Trả về hàm ngắt. */
  connect: (handlers: { onMessage: (event: FocusEvent, payload: unknown) => void; onReady: () => void }) => () => void
}

type Store = Pick<typeof useFocusStore, 'getState'>

export function startFocusRealtime(transport: FocusTransport, store: Store = useFocusStore, now: () => number = Date.now): () => void {
  let active = true
  const snapshot = () => {
    const msg = focusSnapshot(store.getState(), now())
    // Micro-Log đang chờ chỉ thuộc máy bắt đầu. Không phát lại lệnh kết thúc khi nối lại.
    if (msg.timer.status === 'finished') msg.timer = { status: 'idle' }
    return msg
  }
  const disconnect = transport.connect({
    onReady: () => {
      if (active) transport.send('hello', store.getState().rev ? snapshot() : {})
    },
    onMessage: (event, payload) => {
      if (!active) return
      const parsed = FocusSyncMessageSchema.safeParse(payload)
      if (event === 'hello') {
        const s = store.getState()
        if (parsed.success) {
          if (parsed.data.rev > s.rev) s.applyRemote(parsed.data, now())
          else if (parsed.data.rev < s.rev) transport.send('state', snapshot())
        } else if (s.timer.status === 'running' || s.timer.status === 'paused') {
          // Máy mới hoặc client cũ gửi hello rỗng.
          transport.send('state', snapshot())
        }
        return
      }
      if (parsed.success) store.getState().applyRemote(parsed.data, now())
    },
  })
  setFocusBroadcaster((msg: FocusSyncMessage) => transport.send('state', msg))
  return () => {
    active = false
    setFocusBroadcaster(null)
    disconnect()
  }
}

/** Adapter Supabase: kênh private, không nhận lại tin của chính mình. */
export function supabaseFocusTransport(client: SupabaseClient, userId: string): FocusTransport {
  const channel = client.channel(`focus:${userId}`, { config: { private: true, broadcast: { self: false } } })
  return {
    send: (event, payload) => void channel.send({ type: 'broadcast', event, payload }),
    connect: ({ onMessage, onReady }) => {
      channel
        .on('broadcast', { event: 'state' }, ({ payload }) => onMessage('state', payload))
        .on('broadcast', { event: 'hello' }, ({ payload }) => onMessage('hello', payload))
      let active = true
      // Kênh private cần JWT của người dùng TRƯỚC khi subscribe (Realtime Authorization)
      void client.realtime.setAuth().then(() => {
        if (!active) return
        channel.subscribe((status) => {
          if (status === 'SUBSCRIBED') onReady()
        })
      })
      return () => {
        active = false
        void client.removeChannel(channel)
      }
    },
  }
}
