
import React, { useEffect, useState } from 'react'
import {
  Gift,
  Snowflake,
  Plus,
  Users,
  Copy,
  LogIn,
  Lock,
  Check,
  AlertTriangle,
  Heart,
  UserRound,
  ArrowLeft,
  RefreshCw,
  Trash2,
  Pencil,
  ExternalLink
} from 'lucide-react'

import { supabase } from './lib/supabase'
import Snow from './components/Snow'

function App() {
  const [authUserId, setAuthUserId] = useState('')
  const [authReady, setAuthReady] = useState(false)

  const [screen, setScreen] = useState('home')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [eventName, setEventName] = useState('')
  const [eventBudget, setEventBudget] = useState('50')
  const [eventCurrency, setEventCurrency] = useState('AED')
  const [eventDate, setEventDate] = useState('2026-12-24')

  const [joinCode, setJoinCode] = useState('')
  const [participantName, setParticipantName] = useState('')

  const [currentEvent, setCurrentEvent] = useState(null)
  const [currentParticipant, setCurrentParticipant] = useState(null)
  const [participants, setParticipants] = useState([])

  const [myMatch, setMyMatch] = useState('')
  const [drawDone, setDrawDone] = useState(false)

  // Secret Santa animation
  const [isAnimating, setIsAnimating] = useState(false)
  const [rollingName, setRollingName] = useState('')
  const [revealCountdown, setRevealCountdown] = useState(3)

  // Wishlist states
  const [myWishlist, setMyWishlist] = useState([])
  const [santasWishlist, setSantasWishlist] = useState([])

  const [wishlistName, setWishlistName] = useState('')
  const [wishlistStore, setWishlistStore] = useState('')
  const [wishlistPrice, setWishlistPrice] = useState('')
  const [wishlistUrl, setWishlistUrl] = useState('')
  const [wishlistNotes, setWishlistNotes] = useState('')
  const [editingWishlistId, setEditingWishlistId] = useState(null)

  const inviteLink = currentEvent
    ? `${window.location.origin}${window.location.pathname}?join=${currentEvent.join_code}`
    : ''

  const isOwner = currentParticipant?.role === 'controller'

  // Currency formatting
  function formatCurrency(amount, currency = currentEvent?.currency || 'AED') {
    const symbols = {
      AED: 'AED ',
      GBP: '£',
      INR: '₹'
    }

    return `${symbols[currency] || 'AED '}${amount}`
  }

  function extractJoinCode(value) {
    const trimmed = value.trim()

    if (!trimmed) return ''

    try {
      if (trimmed.includes('?') || trimmed.startsWith('http')) {
        const url = new URL(trimmed)
        return url.searchParams.get('join') || trimmed
      }
    } catch {
      return trimmed
    }

    return trimmed
  }

  function showError(message) {
    setError(message)
    setNotice('')
  }

  function showNotice(message) {
    setNotice(message)
    setError('')
  }

  // Anonymous Supabase authentication
  useEffect(() => {
    let mounted = true

    async function setupAuth() {
      try {
        const {
          data: { session },
          error: sessionError
        } = await supabase.auth.getSession()

        if (sessionError) throw sessionError

        let user = session?.user

        if (!user) {
          const { data, error } =
            await supabase.auth.signInAnonymously()

          if (error) throw error

          user = data.user
        }

        if (mounted && user) {
          setAuthUserId(user.id)
          setAuthReady(true)
        }
      } catch (e) {
        if (mounted) {
          setError(`Secure sign-in failed: ${e.message}`)
          setAuthReady(true)
        }
      }
    }

    setupAuth()

    return () => {
      mounted = false
    }
  }, [])

  // Restore event or read invite link
  useEffect(() => {
    if (!authReady || !authUserId) return

    const params = new URLSearchParams(window.location.search)
    const codeFromLink = params.get('join')

    try {
      const saved = localStorage.getItem('decs_current_event')

      if (saved) {
        const parsed = JSON.parse(saved)

        if (
          parsed.userId === authUserId &&
          (!codeFromLink || parsed.event?.join_code === codeFromLink)
        ) {
          setCurrentEvent({
            ...parsed.event,
            currency: parsed.event.currency || 'AED'
          })

          setCurrentParticipant(parsed.participant)
          setScreen('event')

          if (codeFromLink) {
            window.history.replaceState(
              {},
              '',
              window.location.pathname
            )
          }

          return
        }
      }
    } catch (e) {
      console.error('Could not restore saved event:', e)
    }

    if (codeFromLink) {
      setJoinCode(codeFromLink)
      setScreen('join')
    }
  }, [authReady, authUserId])

  // Check draw status without automatically revealing the match
  useEffect(() => {
    if (!authReady || !authUserId || !currentEvent?.id) return

    let mounted = true
    let checking = false

    async function checkDrawStatus() {
      if (checking) return

      checking = true

      try {
        const { data: status, error: statusError } =
          await supabase.rpc('get_draw_status', {
            p_event_id: currentEvent.id
          })

        if (!mounted) return

        if (statusError) {
          console.error(
            'Could not check draw status:',
            statusError.message
          )
          return
        }

        setDrawDone(status === true)

        if (status !== true) {
          setMyMatch('')
          setIsAnimating(false)
          setRollingName('')
        }
      } catch (e) {
        console.error('Draw status check failed:', e.message)
      } finally {
        checking = false
      }
    }

    async function loadParticipants() {
      const { data, error: loadError } = await supabase
        .from('participants')
        .select('id, name, role, created_at')
        .eq('event_id', currentEvent.id)
        .order('created_at', { ascending: true })

      if (!mounted) return

      if (loadError) {
        console.error(
          'Could not load participants:',
          loadError.message
        )
      } else {
        setParticipants(data || [])
      }
    }

    checkDrawStatus()
    loadParticipants()

    const interval = setInterval(checkDrawStatus, 4000)

    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [authReady, authUserId, currentEvent?.id])

  // Save current event session
  function saveSession(event, participant) {
    const savedEvent = {
      ...event,
      currency: event.currency || 'AED'
    }

    localStorage.setItem(
      'decs_current_event',
      JSON.stringify({
        userId: authUserId,
        event: savedEvent,
        participant
      })
    )

    window.history.replaceState(
      {},
      '',
      window.location.pathname
    )

    setCurrentEvent(savedEvent)
    setCurrentParticipant(participant)
    setParticipants([])
    setMyMatch('')
    setDrawDone(false)
    setIsAnimating(false)
    setRollingName('')
    setMyWishlist([])
    setSantasWishlist([])
    setScreen('event')
  }

  // Create event
  async function createEvent() {
    showError('')

    if (!authReady || !authUserId) {
      showError('Please wait for secure sign-in to finish.')
      return
    }

    if (!eventName.trim()) {
      showError('Please enter an event name.')
      return
    }

    if (
      eventBudget.trim() === '' ||
      !Number.isFinite(Number(eventBudget)) ||
      Number(eventBudget) < 0
    ) {
      showError('Please enter a valid gift budget.')
      return
    }

    setBusy(true)

    try {
      const code = crypto.randomUUID()

      const { data: event, error: eventError } = await supabase
        .from('events')
        .insert({
          owner_id: authUserId,
          group_name: eventName.trim(),
          join_code: code,
          budget: Number(eventBudget),
          currency: eventCurrency,
          exchange_date: eventDate || null
        })
        .select()
        .single()

      if (eventError) throw eventError

      const { data: owner, error: participantError } =
        await supabase
          .from('participants')
          .insert({
            event_id: event.id,
            user_id: authUserId,
            name: 'Event Owner',
            role: 'controller'
          })
          .select()
          .single()

      if (participantError) {
        throw new Error(
          `Event created, but owner registration failed: ${participantError.message}`
        )
      }

      saveSession(event, owner)
      showNotice('Your Secret Santa event has been created!')
    } catch (e) {
      showError(`Could not create event: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  // Join event
  async function joinEvent() {
    showError('')

    if (!authReady || !authUserId) {
      showError('Please wait for secure sign-in to finish.')
      return
    }

    if (!participantName.trim()) {
      showError('Please enter your name.')
      return
    }

    const cleanJoinCode = extractJoinCode(joinCode)

    if (!cleanJoinCode) {
      showError('Please enter an event invite code.')
      return
    }

    setBusy(true)

    try {
      const { data, error: joinError } = await supabase.rpc(
        'join_event_with_currency',
        {
          p_join_code: cleanJoinCode,
          p_name: participantName.trim()
        }
      )

      if (joinError) throw joinError

      const result = Array.isArray(data) ? data[0] : data

      if (!result) {
        throw new Error('The event could not be found.')
      }

      const event = {
        id: result.event_id,
        group_name: result.group_name,
        budget: result.budget,
        currency: result.currency || 'AED',
        exchange_date: result.exchange_date,
        join_code: cleanJoinCode
      }

      const participant = {
        id: result.participant_id,
        event_id: result.event_id,
        user_id: authUserId,
        name: participantName.trim(),
        role: 'participant'
      }

      saveSession(event, participant)
      showNotice(`Welcome to ${event.group_name}!`)
    } catch (e) {
      showError(`Could not join event: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  // Refresh guest list
  async function loadParticipants(eventId) {
    const { data, error: loadError } = await supabase
      .from('participants')
      .select('id, name, role, created_at')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true })

    if (loadError) {
      console.error('Could not load participants:', loadError.message)
      return
    }

    setParticipants(data || [])
  }

  async function refreshParticipants() {
    if (!currentEvent) return

    setBusy(true)

    try {
      await loadParticipants(currentEvent.id)
      showNotice('Participant list refreshed.')
    } finally {
      setBusy(false)
    }
  }

  // Start Secret Santa draw
  async function startDraw() {
    if (!currentEvent) return

    if (participants.length < 2) {
      showError('At least two participants are needed.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure? The Secret Santa draw cannot be repeated.'
    )

    if (!confirmed) return

    setBusy(true)
    showError('')

    try {
      const { error: drawError } = await supabase.rpc(
        'start_secret_santa',
        {
          p_event_id: currentEvent.id
        }
      )

      if (drawError) throw drawError

      setDrawDone(true)
      showNotice('The Secret Santa draw is complete! 🎅')

      await revealMyMatch()
    } catch (e) {
      showError(`Could not start draw: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  // Reveal only the signed-in participant's match
  async function revealMyMatch() {
    if (!currentEvent || isAnimating || myMatch) return

    setBusy(true)
    showError('')

    try {
      const { data, error: matchError } = await supabase.rpc(
        'get_my_secret_santa',
        {
          p_event_id: currentEvent.id
        }
      )

      if (matchError) throw matchError

      if (!data || data.length === 0) {
        setDrawDone(false)
        showNotice('The draw has not started yet. Ask the controller!')
        return
      }

      const actualMatch = data[0].receiver_name

      const names = participants
        .map(person => person.name)
        .filter(Boolean)

      const animationNames = names.length > 0
        ? names
        : ['Santa', 'Rudolph', 'Frosty', 'The Elves']

      setMyMatch('')
      setDrawDone(true)
      setIsAnimating(true)
      setRevealCountdown(3)
      setRollingName('🎄 Getting ready...')

      // Countdown
      for (let count = 3; count > 0; count--) {
        setRevealCountdown(count)

        const endTime = Date.now() + 700

        while (Date.now() < endTime) {
          const randomName =
            animationNames[
              Math.floor(Math.random() * animationNames.length)
            ]

          setRollingName(randomName)

          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }

      setRollingName(actualMatch)
      setRevealCountdown(0)

      await new Promise(resolve => setTimeout(resolve, 500))

      setMyMatch(actualMatch)
      setIsAnimating(false)

      showNotice('Your Secret Santa match is ready! 🎁')
    } catch (e) {
      setIsAnimating(false)
      setRollingName('')
      showError(`Could not reveal your match: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  // Load personal wishlist
  async function loadMyWishlist() {
    if (!currentEvent || !currentParticipant) return

    const { data, error: wishlistError } = await supabase
      .from('wishlist_items')
      .select('*')
      .eq('participant_id', currentParticipant.id)
      .order('created_at', { ascending: true })

    if (wishlistError) {
      showError(`Could not load your wishlist: ${wishlistError.message}`)
      return
    }

    setMyWishlist(data || [])
  }

  // Load wishlist of assigned person
  async function loadSantasWishlist() {
    if (!currentEvent || !drawDone) {
      setSantasWishlist([])
      return
    }

    const { data, error: wishlistError } = await supabase.rpc(
      'get_my_santas_wishlist',
      {
        p_event_id: currentEvent.id
      }
    )

    if (wishlistError) {
      showError(
        `Could not load your Secret Santa's wishlist: ${wishlistError.message}`
      )
      return
    }

    setSantasWishlist(data || [])
  }

  // Load both wishlists when event or draw status changes
  useEffect(() => {
    if (!currentEvent?.id || !currentParticipant?.id) return

    loadMyWishlist()
    loadSantasWishlist()
  }, [
    currentEvent?.id,
    currentParticipant?.id,
    drawDone
  ])

  // Save a wishlist item
  async function saveWishlistItem() {
    if (!wishlistName.trim()) {
      showError('Please enter a gift idea.')
      return
    }

    if (
      wishlistPrice !== '' &&
      (!Number.isFinite(Number(wishlistPrice)) ||
        Number(wishlistPrice) < 0)
    ) {
      showError('Please enter a valid gift price.')
      return
    }

    setBusy(true)
    showError('')

    try {
      const item = {
        event_id: currentEvent.id,
        participant_id: currentParticipant.id,
        name: wishlistName.trim(),
        store: wishlistStore.trim(),
        price: wishlistPrice !== '' ? Number(wishlistPrice) : null,
        url: wishlistUrl.trim(),
        notes: wishlistNotes.trim()
      }

      let result

      if (editingWishlistId) {
        result = await supabase
          .from('wishlist_items')
          .update(item)
          .eq('id', editingWishlistId)
          .eq('participant_id', currentParticipant.id)
      } else {
        result = await supabase
          .from('wishlist_items')
          .insert({
            ...item,
            purchased: false
          })
      }

      if (result.error) throw result.error

      setWishlistName('')
      setWishlistStore('')
      setWishlistPrice('')
      setWishlistUrl('')
      setWishlistNotes('')
      setEditingWishlistId(null)

      await loadMyWishlist()
      showNotice('Wishlist saved! 🎁')
    } catch (e) {
      showError(`Could not save wishlist item: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  // Edit wishlist item
  function editWishlistItem(item) {
    setEditingWishlistId(item.id)
    setWishlistName(item.name || '')
    setWishlistStore(item.store || '')
    setWishlistPrice(item.price ?? '')
    setWishlistUrl(item.url || '')
    setWishlistNotes(item.notes || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Cancel wishlist editing
  function cancelWishlistEdit() {
    setEditingWishlistId(null)
    setWishlistName('')
    setWishlistStore('')
    setWishlistPrice('')
    setWishlistUrl('')
    setWishlistNotes('')
  }

  // Delete wishlist item
  async function deleteWishlistItem(id) {
    if (!window.confirm('Delete this gift idea?')) return

    const { error: deleteError } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('id', id)
      .eq('participant_id', currentParticipant.id)

    if (deleteError) {
      showError(`Could not delete item: ${deleteError.message}`)
      return
    }

    await loadMyWishlist()
    showNotice('Gift idea deleted.')
  }

  // Copy invitation
  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteLink)
      showNotice('Invite link copied! Share it with your friends.')
    } catch {
      showError('Could not copy automatically. Copy the invite link manually.')
    }
  }

  // Leave event
  function leaveEvent() {
    localStorage.removeItem('decs_current_event')
    setCurrentEvent(null)
    setCurrentParticipant(null)
    setParticipants([])
    setMyMatch('')
    setDrawDone(false)
    setIsAnimating(false)
    setRollingName('')
    setMyWishlist([])
    setSantasWishlist([])
    cancelWishlistEdit()
    setNotice('')
    setError('')
    setScreen('home')

    window.history.replaceState(
      {},
      '',
      window.location.pathname
    )
  }

  function openJoinScreen() {
    setJoinCode('')
    setParticipantName('')
    setNotice('')
    setError('')
    setScreen('join')
  }

  return (
    <div className="app-shell">
      <Snow />

      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault()
            leaveEvent()
          }}
        >
          <span className="brand-mark">
            <Gift size={22} />
          </span>
          <span>Dec’s <b>Secret</b> Santa</span>
        </a>

        <div className="top-note">
          <Snowflake size={15} />
          A little magic, shared
        </div>
      </header>

      <main className="main-wrap">
        <section className="hero">
          <div className="eyebrow">
            <span /> THE MOST WONDERFUL EXCHANGE OF THE YEAR <span />
          </div>

          <h1>
            Make it a <em>Secret</em>
            <br />
            Santa season.
          </h1>

          <p>
            Gather your favourite people, draw a name, and make
            someone's Christmas a little brighter.
          </p>

          <div className="hero-decor">✳ <span>✦</span> ❄</div>
        </section>

        {(notice || error) && (
          <div className={`notice ${error ? 'notice-error' : ''}`}>
            <span>
              {error
                ? <AlertTriangle size={17} />
                : <Check size={17} />}
            </span>

            <div>{error || notice}</div>

            <button
              onClick={() => {
                setNotice('')
                setError('')
              }}
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        )}

        {!authReady && (
          <section className="panel empty-state">
            <RefreshCw size={25} />
            <h3>Preparing Santa's workshop…</h3>
            <p>Setting up your secure connection.</p>
          </section>
        )}

        {authReady && screen === 'home' && (
          <>
            <div className="step-heading">
              <span className="step-number">01</span>
              <div>
                <h2>Start your celebration</h2>
                <p>Create a new exchange or join your friends.</p>
              </div>
            </div>

            <section className="panel">
              <div className="form-grid">
                <div className="span-2">
                  <div className="sync-intro">
                    <div className="sync-icon">
                      <Plus size={23} />
                    </div>
                    <div>
                      <h3>Create an event</h3>
                      <p>Start a new Secret Santa and become its owner.</p>
                    </div>
                  </div>

                  <button
                    className="primary-button"
                    onClick={() => setScreen('create')}
                  >
                    <Gift size={17} />
                    Create Event →
                  </button>
                </div>

                <div className="span-2">
                  <div className="section-divider">
                    <span>OR</span>
                  </div>

                  <div className="sync-intro">
                    <div className="sync-icon">
                      <Users size={23} />
                    </div>
                    <div>
                      <h3>Join an event</h3>
                      <p>Have an invite link or code? Join your group.</p>
                    </div>
                  </div>

                  <button
                    className="secondary-button"
                    onClick={openJoinScreen}
                  >
                    <LogIn size={17} />
                    Join Event →
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {authReady && screen === 'create' && (
          <>
            <div className="step-heading">
              <span className="step-number">01</span>
              <div>
                <h2>Create your event</h2>
                <p>Make your own Christmas exchange.</p>
              </div>
            </div>

            <section className="panel setup-panel">
              <label className="field">
                Event name
                <input
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. Family Christmas 2026"
                />
              </label>

              <div className="form-grid">
                <label className="field">
                  Currency
                  <select
                    value={eventCurrency}
                    onChange={(e) => setEventCurrency(e.target.value)}
                  >
                    <option value="AED">🇦🇪 AED – UAE Dirham</option>
                    <option value="GBP">🇬🇧 GBP – British Pound</option>
                    <option value="INR">🇮🇳 INR – Indian Rupee</option>
                  </select>
                </label>

                <label className="field">
                  Gift budget
                  <div className="input-prefix">
                    <span>
                      {eventCurrency === 'AED'
                        ? 'AED'
                        : eventCurrency === 'GBP'
                          ? '£'
                          : '₹'}
                    </span>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={eventBudget}
                      onChange={(e) => setEventBudget(e.target.value)}
                    />
                  </div>
                </label>

                <label className="field">
                  Exchange date
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </label>
              </div>

              <div className="draw-footer">
                <button
                  className="text-button"
                  onClick={() => setScreen('home')}
                >
                  <ArrowLeft size={15} /> Back
                </button>

                <button
                  className="primary-button"
                  onClick={createEvent}
                  disabled={busy || !authReady}
                >
                  <Plus size={17} />
                  {busy ? 'Creating…' : 'Create Event'}
                </button>
              </div>
            </section>
          </>
        )}

        {authReady && screen === 'join' && (
          <>
            <div className="step-heading">
              <span className="step-number">01</span>
              <div>
                <h2>Join the celebration</h2>
                <p>Enter your name and event invite code.</p>
              </div>
            </div>

            <section className="panel setup-panel">
              <label className="field">
                Your name
                <input
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  placeholder="Enter your name"
                />
              </label>

              <label className="field">
                Event invite code
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Paste your invite code or full invite link"
                />
              </label>

              <div className="draw-footer">
                <button
                  className="text-button"
                  onClick={() => setScreen('home')}
                >
                  <ArrowLeft size={15} /> Back
                </button>

                <button
                  className="primary-button"
                  onClick={joinEvent}
                  disabled={busy || !authReady}
                >
                  <LogIn size={17} />
                  {busy ? 'Joining…' : 'Join Event'}
                </button>
              </div>
            </section>
          </>
        )}

        {authReady && screen === 'event' && currentEvent && (
          <>
            <div className="step-heading">
              <span className="step-number">02</span>

              <div>
                <h2>{currentEvent.group_name}</h2>
                <p>
                  Welcome, {currentParticipant?.name || 'Santa'}!
                </p>
              </div>

              <button
                className="text-button"
                onClick={leaveEvent}
              >
                Leave
              </button>
            </div>

            <section className="panel setup-panel">
              <div className="sync-intro">
                <div className="sync-icon">
                  <Gift size={23} />
                </div>
                <div>
                  <h3>Secret Santa event</h3>
                  <p>
                    {isOwner
                      ? 'You are the event owner.'
                      : 'You have joined this event.'}
                  </p>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  Gift budget
                  <h3>
                    {formatCurrency(currentEvent.budget)}
                  </h3>
                </div>

                <div className="field">
                  Exchange date
                  <h3>{currentEvent.exchange_date || 'Not set'}</h3>
                </div>
              </div>

              <div className="section-divider">
                <span>YOUR INVITE LINK</span>
              </div>

              {isOwner ? (
                <>
                  <p className="privacy-note">
                    Share this link with everyone you want to invite.
                  </p>

                  <input
                    className="invite-input"
                    value={inviteLink}
                    readOnly
                  />

                  <button
                    className="primary-button"
                    onClick={copyInviteLink}
                  >
                    <Copy size={16} /> Copy invite link
                  </button>
                </>
              ) : (
                <p className="privacy-note">
                  You have joined this event. Ask the owner if you need
                  the invite link for another person.
                </p>
              )}
            </section>

            <div className="step-heading second">
              <span className="step-number">03</span>

              <div>
                <h2>The guest list</h2>
                <p>
                  {isOwner
                    ? 'Everyone who has joined your event.'
                    : 'Your participation in this event.'}
                </p>
              </div>

              {isOwner && (
                <button
                  className="text-button"
                  onClick={refreshParticipants}
                  disabled={busy}
                >
                  <RefreshCw size={15} />
                </button>
              )}
            </div>

            <section className="panel">
              {isOwner ? (
                <>
                  <div className="section-divider">
                    <span>{participants.length} PARTICIPANTS</span>
                  </div>

                  {participants.length === 0 ? (
                    <div className="empty-state">
                      <Users size={28} />
                      <h3>No guests yet</h3>
                      <p>Share your invite link to get started.</p>
                    </div>
                  ) : (
                    <div className="people-list">
                      {participants.map((person, index) => (
                        <div className="person-row" key={person.id}>
                          <span className="person-index">
                            {String(index + 1).padStart(2, '0')}
                          </span>

                          <div className="avatar-wrap">
                            <UserRound size={18} />
                          </div>

                          <div>
                            <b>{person.name}</b>
                            <small>
                              {person.role === 'controller'
                                ? 'Event owner'
                                : 'Participant'}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="empty-state">
                  <Lock size={28} />
                  <h3>You're on the guest list!</h3>
                  <p>
                    The event owner manages the participant list.
                  </p>
                </div>
              )}
            </section>

            {/* SECRET SANTA DRAW */}
            <section className="panel setup-panel">
              <div className="empty-state">
                <Gift size={30} />
                <h3>Secret Santa Draw</h3>

                {drawDone ? (
                  <p>The draw is complete! Your assignment is saved.</p>
                ) : (
                  <p>
                    Everyone gets one person to buy a Christmas gift for.
                  </p>
                )}

                {isOwner && !drawDone && (
                  <button
                    className="primary-button"
                    onClick={startDraw}
                    disabled={busy || participants.length < 2}
                  >
                    {busy ? 'Drawing...' : '🎅 Start Secret Santa Draw'}
                  </button>
                )}

                {!isOwner && !drawDone && (
                  <p>Waiting for the event controller to start the draw.</p>
                )}

                {drawDone && !myMatch && !isAnimating && (
                  <button
                    className="primary-button"
                    onClick={revealMyMatch}
                    disabled={busy}
                  >
                    {busy ? 'Loading...' : '🎁 Reveal My Match'}
                  </button>
                )}

                {(isAnimating || myMatch) && (
                  <div className={`match-reveal ${isAnimating ? 'revealing' : 'revealed'}`}>
                    {isAnimating ? (
                      <>
                        <div className="gift-animation">🎁</div>
                        <h2>Your Secret Santa is...</h2>

                        <div className="countdown-number">
                          {revealCountdown > 0 ? revealCountdown : '🎅'}
                        </div>

                        <h1 className="rolling-name">
                          {rollingName || '🎄 Santa 🎄'}
                        </h1>

                        <p>Shhh... the magic is happening!</p>
                      </>
                    ) : (
                      <>
                        <div className="gift-animation">🎁</div>
                        <h2>Your Secret Santa match is...</h2>
                        <h1 className="final-match">🎄 {myMatch} 🎄</h1>
                        <p>Keep it a secret! Don't tell anyone! ❤️</p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* MY WISHLIST */}
            <div className="step-heading second">
              <span className="step-number">04</span>
              <div>
                <h2>My Wishlist</h2>
                <p>Add gift ideas for your Secret Santa.</p>
              </div>
            </div>

            <section className="panel setup-panel">
              <div className="sync-intro">
                <div className="sync-icon">
                  <Gift size={23} />
                </div>
                <div>
                  <h3>Gift ideas</h3>
                  <p>Your wishlist is private until your assigned Santa views it.</p>
                </div>
              </div>

              <label className="field">
                Gift name *
                <input
                  value={wishlistName}
                  onChange={(e) => setWishlistName(e.target.value)}
                  placeholder="e.g. Wireless headphones"
                />
              </label>

              <div className="form-grid">
                <label className="field">
                  Store
                  <input
                    value={wishlistStore}
                    onChange={(e) => setWishlistStore(e.target.value)}
                    placeholder="e.g. Amazon"
                  />
                </label>

                <label className="field">
                  Approximate price ({currentEvent.currency || 'AED'})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={wishlistPrice}
                    onChange={(e) => setWishlistPrice(e.target.value)}
                    placeholder="e.g. 150"
                  />
                </label>
              </div>

              <label className="field">
                Product link
                <input
                  type="url"
                  value={wishlistUrl}
                  onChange={(e) => setWishlistUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>

              <label className="field">
                Notes
                <input
                  value={wishlistNotes}
                  onChange={(e) => setWishlistNotes(e.target.value)}
                  placeholder="Colour, size, preferences..."
                />
              </label>

              <div className="draw-footer">
                {editingWishlistId && (
                  <button
                    className="text-button"
                    onClick={cancelWishlistEdit}
                  >
                    Cancel
                  </button>
                )}

                <button
                  className="primary-button"
                  onClick={saveWishlistItem}
                  disabled={busy}
                >
                  <Plus size={16} />
                  {busy
                    ? 'Saving...'
                    : editingWishlistId
                      ? 'Update Gift'
                      : 'Add Gift'}
                </button>
              </div>

              <div className="section-divider">
                <span>MY GIFT IDEAS · {myWishlist.length}</span>
              </div>

              {myWishlist.length === 0 ? (
                <div className="empty-state">
                  <Gift size={25} />
                  <h3>Your wishlist is empty</h3>
                  <p>Add your first gift idea above!</p>
                </div>
              ) : (
                <div className="people-list">
                  {myWishlist.map((item) => (
                    <div className="person-row" key={item.id}>
                      <div className="avatar-wrap">
                        <Gift size={18} />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b>{item.name}</b>

                        <small>
                          {item.store || 'No store specified'}
                          {item.price != null
                            ? ` · ${formatCurrency(item.price)}`
                            : ''}
                        </small>

                        {item.url && (
                          <small>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              View gift link <ExternalLink size={12} />
                            </a>
                          </small>
                        )}

                        {item.notes && <small>{item.notes}</small>}

                        <small>
                          {item.purchased
                            ? 'Purchased'
                            : 'Not purchased'}
                        </small>
                      </div>

                      <button
                        className="text-button"
                        onClick={() => editWishlistItem(item)}
                        aria-label="Edit gift"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        className="text-button"
                        onClick={() => deleteWishlistItem(item.id)}
                        aria-label="Delete gift"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ASSIGNED PERSON'S WISHLIST */}
            {drawDone && (
              <>
                <div className="step-heading second">
                  <span className="step-number">05</span>
                  <div>
                    <h2>My Secret Santa's Wishlist</h2>
                    <p>Gift ideas from the person you're buying for.</p>
                  </div>
                </div>

                <section className="panel setup-panel">
                  <div className="sync-intro">
                    <div className="sync-icon">
                      <Heart size={23} />
                    </div>
                    <div>
                      <h3>Surprise them!</h3>
                      <p>Only your assigned person's wishlist appears here.</p>
                    </div>
                  </div>

                  {santasWishlist.length === 0 ? (
                    <div className="empty-state">
                      <Gift size={25} />
                      <h3>No gift ideas yet</h3>
                      <p>
                        Your assigned person hasn't added anything to
                        their wishlist.
                      </p>
                    </div>
                  ) : (
                    <div className="people-list">
                      {santasWishlist.map((item) => (
                        <div className="person-row" key={item.id}>
                          <div className="avatar-wrap">
                            <Gift size={18} />
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <b>{item.name}</b>

                            <small>
                              {item.store || 'No store specified'}
                              {item.price != null
                                ? ` · ${formatCurrency(item.price)}`
                                : ''}
                            </small>

                            {item.url && (
                              <small>
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  View gift link <ExternalLink size={12} />
                                </a>
                              </small>
                            )}

                            {item.notes && <small>{item.notes}</small>}

                            <small>
                              {item.purchased
                                ? 'Already purchased'
                                : 'Still available'}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}

        <footer>
          <div className="footer-sprig">✳</div>

          <p>
            Made with a little <Heart size={12} fill="currentColor" />
            {' '}and a lot of Christmas spirit.
          </p>

          <span>DEC'S GENERATOR · {new Date().getFullYear()}</span>
          <span>Made by Dec ❤️</span>
        </footer>
      </main>
    </div>
  )
}

export default App
