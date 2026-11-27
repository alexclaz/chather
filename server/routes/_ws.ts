export default defineWebSocketHandler({
  async upgrade(request) {
    try {
      await requireUserSession(request)
    }
    catch {
      // No valid session: reject the handshake instead of leaving the connection hanging
      return new Response('Unauthorized', { status: 401 })
    }
  },
  async open(peer) {
    try {
      const { user } = await requireUserSession(peer)
      // Company, role and blocked status always come from the database (the session may be stale)
      const fresh = await loadActiveUser(user.id)
      if (!fresh) {
        peer.send(JSON.stringify({ t: 'kicked', key: 'rt.kicked.inactive' }))
        peer.close(4003, 'inactive')
        return
      }
      await rtOpen(peer, fresh)
    }
    catch {
      peer.close(4001, 'unauthorized')
    }
  },
  async message(peer, message) {
    await rtMessage(peer, message.text())
  },
  close(peer) {
    rtClose(peer)
  },
  error(peer) {
    rtClose(peer)
  },
})
