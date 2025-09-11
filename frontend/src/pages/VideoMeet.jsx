import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom';
import io from "socket.io-client";
import { Badge, IconButton, TextField, Button } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import server from '../environment';

const server_url = server;

// Keep a module-level connections map (peerId -> RTCPeerConnection)
const connections = {}

const peerConfigConnections = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: [
        "turn:openrelay.metered.ca:80",
        "turn:openrelay.metered.ca:443",
        "turn:openrelay.metered.ca:443?transport=tcp"
      ],
      username: "openrelayproject",
      credential: "openrelayproject"
    }
  ]
}

export default function VideoMeetComponent() {
  // ...existing code...
  const navigate = useNavigate();
  const socketRef = useRef(null)
  const socketIdRef = useRef(null)

  const localVideoRef = useRef(null)
  // ...existing code...

  const [videoEnabled, setVideoEnabled] = useState(true)
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [screenEnabled, setScreenEnabled] = useState(false)
  const [screenAvailable, setScreenAvailable] = useState(false)

  const [videos, setVideos] = useState([]) // [{ socketId, stream }]
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState("")
  const [newMessages, setNewMessages] = useState(0)

  const [askForUsername, setAskForUsername] = useState(true)
  const [username, setUsername] = useState("")
  const [showChat, setShowChat] = useState(false)

  // single local stream stored on window.localStream (keeps compatibility with your rest)
  // but we obtain it reliably once
  useEffect(() => {
    (async () => {
      try {
        // Check display media capability
        setScreenAvailable(typeof navigator.mediaDevices.getDisplayMedia === 'function')

        // try to get both audio+video in one call; user can deny; handle fallback
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        window.localStream = stream
        if (localVideoRef.current) localVideoRef.current.srcObject = stream

        // set enabled flags according to tracks
        const vTrack = stream.getVideoTracks()[0]
        const aTrack = stream.getAudioTracks()[0]
        setVideoEnabled(!!vTrack ? vTrack.enabled : false)
        setAudioEnabled(!!aTrack ? aTrack.enabled : false)

        // ensure tracks stop handlers are handled if user stops them from browser UI
        stream.getTracks().forEach(track => {
          track.onended = () => {
            // if track ended, reflect UI
            if (track.kind === 'video') setVideoEnabled(false)
            if (track.kind === 'audio') setAudioEnabled(false)
          }
        })
      } catch (err) {
        // user denied or not available
        console.warn("Could not get user media at startup:", err)
        window.localStream = null
      }
    })()
    // run once
  }, [])

  // Always set the local video element's srcObject when the ref or stream changes
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = window.localStream || null;
    }
  }, [localVideoRef, askForUsername]);

  // Helper: create peer connection (id = remote peer id)
  function createPeerConnection(peerId, isInitiator = false) {
    if (connections[peerId]) return connections[peerId]

    const pc = new RTCPeerConnection(peerConfigConnections)
    connections[peerId] = pc

    // send ice candidates to remote peer
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current.emit('signal', peerId, JSON.stringify({ ice: event.candidate }))
      }
    }

    // Handle remote tracks (video/audio)
    pc.ontrack = (event) => {
      setVideos(prevVideos => {
        const existing = prevVideos.find(v => v.socketId === peerId);
        if (existing) {
          event.streams[0].getTracks().forEach(track => {
            if (!existing.stream.getTracks().find(t => t.id === track.id)) {
              existing.stream.addTrack(track);
            }
          });
          return [...prevVideos];
        } else {
          return [...prevVideos, { socketId: peerId, stream: event.streams[0] }];
        }
      });
    };

    // Always add local tracks to the peer connection
    if (window.localStream) {
      window.localStream.getTracks().forEach(track => {
        try {
          pc.addTrack(track, window.localStream);
        } catch (e) {}
      });
    }

    // If initiator, create and send offer
    if (isInitiator) {
      pc.createOffer().then(offer => pc.setLocalDescription(offer)).then(() => {
        socketRef.current.emit('signal', peerId, JSON.stringify({ sdp: pc.localDescription }))
      }).catch(e => console.error('Offer error:', e));
    }

    return pc;
  }

  // Called when we receive signals from server
  const gotMessageFromServer = async (fromId, message) => {
    // ignore our own broadcasts
    if (fromId === socketIdRef.current) return
    let signal
    try {
      signal = JSON.parse(message)
    } catch (e) {
      console.error("Invalid signal JSON", e)
      return
    }

    // ensure connection exists
    if (!connections[fromId]) {
      // create responder peer (not initiator) - we'll set remote desc then answer
      createPeerConnection(fromId, false)
    }

    const pc = connections[fromId]
    if (!pc) {
      console.error("No peer connection available for", fromId)
      return
    }

    try {
      if (signal.sdp) {
        const sdp = signal.sdp
        await pc.setRemoteDescription(new RTCSessionDescription(sdp))

        if (sdp.type === 'offer') {
          // create answer
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          socketRef.current.emit('signal', fromId, JSON.stringify({ sdp: pc.localDescription }))
        }
      } else if (signal.ice) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.ice))
      }
    } catch (e) {
      console.error("Error handling signal from", fromId, e)
    }
  }

  // Connect to socket and set up signaling handlers
  const connectToSocketServer = () => {
    socketRef.current = io.connect(server_url, { secure: false })
    socketRef.current.on('connect', () => {
      socketIdRef.current = socketRef.current.id
      // join room based on URL like before
      socketRef.current.emit('join-call', window.location.href)
    })

    socketRef.current.on('signal', gotMessageFromServer)

    socketRef.current.on('chat-message', (data, sender) => {
      setMessages(prev => [...prev, { sender, data }])
      setNewMessages(n => n + 1)
    })

    socketRef.current.on('user-left', (id) => {
      // cleanup
      if (connections[id]) {
        try { connections[id].close() } catch (e) {}
        delete connections[id]
      }
      setVideos(prev => prev.filter(v => v.socketId !== id))
    })

    // user-joined: server sends (joiningId, clientsList)
    socketRef.current.on('user-joined', (joiningId, clients) => {
      // For every client in the list, ensure there's a peer connection entry.
      clients.forEach(clientId => {
        if (clientId === socketIdRef.current) return // skip self

        // If the joiningId equals our id, *we* are the new joiner and should initiate offers to others
        if (joiningId === socketIdRef.current) {
          // Create peer and initiate (we're the initiator)
          createPeerConnection(clientId, true) // initiator true
        } else if (clientId === joiningId) {
          // Somebody else joined (clientId is the new remote), create a peer but don't initiate.
          createPeerConnection(clientId, false)
        } else {
          // existing pairing info - ensure connection exists so that if we later need it, it's ready
          if (!connections[clientId]) {
            createPeerConnection(clientId, false)
          }
        }
      })

      // If we are not the new joiner, do nothing; the new joiner will create offers to us.
      // If we are the joiner, offers were created above.
    })
  }

  // Toggle video by enabling/disabling the video track(s)
  const handleVideo = () => {
    const stream = window.localStream
    if (stream) {
      const vtrack = stream.getVideoTracks()[0]
      if (vtrack) {
        vtrack.enabled = !vtrack.enabled
        setVideoEnabled(vtrack.enabled)
        return
      }
    }
    // fallback: if no stream currently, try to get one (single-track request)
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true })
        if (!window.localStream) window.localStream = s
        else {
          s.getTracks().forEach(t => window.localStream.addTrack(t))
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = window.localStream
        // add tracks to existing peer connections
        Object.values(connections).forEach(pc => {
          try {
            window.localStream.getTracks().forEach(track => pc.addTrack(track, window.localStream))
          } catch (e) {}
        })
        setVideoEnabled(true)
      } catch (e) {
        console.error("Could not enable video", e)
      }
    })()
  }

  // Toggle audio
  const handleAudio = () => {
    const stream = window.localStream
    if (stream) {
      const atrack = stream.getAudioTracks()[0]
      if (atrack) {
        atrack.enabled = !atrack.enabled
        setAudioEnabled(atrack.enabled)
        return
      }
    }

    // fallback: try to request audio only
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!window.localStream) window.localStream = s
        else s.getAudioTracks().forEach(t => window.localStream.addTrack(t))
        if (localVideoRef.current) localVideoRef.current.srcObject = window.localStream
        Object.values(connections).forEach(pc => {
          try {
            window.localStream.getTracks().forEach(track => pc.addTrack(track, window.localStream))
          } catch (e) {}
        })
        setAudioEnabled(true)
      } catch (e) {
        console.error("Could not enable audio", e)
      }
    })()
  }

  // Screen share toggle - simple implementation
  const handleScreen = async () => {
    if (!screenEnabled) {
      try {
        const dispStream = await navigator.mediaDevices.getDisplayMedia({ video: true })
        // replace video track in localStream and update peers
        const screenTrack = dispStream.getVideoTracks()[0]
        if (window.localStream) {
          // remove existing video tracks
          window.localStream.getVideoTracks().forEach(t => {
            try { t.stop() } catch (e) {}
            // also we could removeTrack, but removing track from original stream is fine for simple replacement
          })
          window.localStream = new MediaStream([screenTrack, ...window.localStream.getAudioTracks()])
        } else {
          window.localStream = dispStream
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = window.localStream

        // replace sender tracks in peer connections (if RTCRtpSender exists)
        Object.values(connections).forEach(pc => {
          try {
            const senders = pc.getSenders()
            const videoSender = senders.find(s => s.track && s.track.kind === 'video')
            if (videoSender) {
              videoSender.replaceTrack(screenTrack)
            } else {
              pc.addTrack(screenTrack, window.localStream)
            }
            // renegotiate by creating offer (simple approach for screen share)
            pc.createOffer().then(offer => pc.setLocalDescription(offer)).then(() => {
              // the peer id for this pc we don't have in this map here, but we do have connections keyed by peer id
              const peerEntries = Object.entries(connections)
              for (const [peerId, pconn] of peerEntries) {
                if (pconn === pc) {
                  socketRef.current.emit('signal', peerId, JSON.stringify({ sdp: pc.localDescription }))
                }
              }
            }).catch(e => console.warn("Renegotiate after screen share error:", e))
          } catch (e) { console.warn(e) }
        })

        // when screen stops, restore camera

        screenTrack.onended = async () => {
          // get camera again
          try {
            const camStream = await navigator.mediaDevices.getUserMedia({ video: true })
            const camTrack = camStream.getVideoTracks()[0]
            // replace back
            if (window.localStream) {
              // remove all video tracks
              window.localStream.getVideoTracks().forEach(t => {
                try { t.stop() } catch (e) {}
                window.localStream.removeTrack(t);
              })
              window.localStream.addTrack(camTrack)
            } else {
              window.localStream = camStream
            }
            if (localVideoRef.current) localVideoRef.current.srcObject = window.localStream

            Object.values(connections).forEach(pc => {
              try {
                const senders = pc.getSenders()
                const videoSender = senders.find(s => s.track && s.track.kind === 'video')
                if (videoSender) {
                  videoSender.replaceTrack(camTrack)
                } else {
                  pc.addTrack(camTrack, window.localStream)
                }
                pc.createOffer().then(offer => pc.setLocalDescription(offer)).then(() => {
                  const peerEntries = Object.entries(connections)
                  for (const [peerId, pconn] of peerEntries) {
                    if (pconn === pc) {
                      socketRef.current.emit('signal', peerId, JSON.stringify({ sdp: pc.localDescription }))
                    }
                  }
                })
              } catch (e) {}
            })

            setScreenEnabled(false)
          } catch (e) {
            console.warn("Couldn't restore camera after screen share", e)
            setScreenEnabled(false)
          }
        }

        setScreenEnabled(true)
      } catch (e) {
        console.warn("Screen share failed", e)
      }
    } else {
      // stop screen - simply stop video tracks and try to re-enable camera
      window.localStream && window.localStream.getVideoTracks().forEach(t => t.stop())
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: true })
        cam.getTracks().forEach(t => window.localStream.addTrack(t))
        if (localVideoRef.current) localVideoRef.current.srcObject = window.localStream
      } catch (e) { console.warn(e) }
      setScreenEnabled(false)
    }
  }

  const handleEndCall = () => {
    try {
      if (localVideoRef.current && localVideoRef.current.srcObject) {
        localVideoRef.current.srcObject.getTracks().forEach(t => t.stop())
      }
      Object.values(connections).forEach(pc => {
        try { pc.close() } catch (e) {}
      })
      Object.keys(connections).forEach(k => delete connections[k])
      window.localStream = null
    } catch (e) {}
    window.location.href = "/"
  }

  // ...existing code...

  const sendMessage = () => {
    if (socketRef.current) {
      socketRef.current.emit('chat-message', message, username)
      setMessage("")
    }
  }

  const connect = () => {
    setMessages([]); // Clear chat history for new guest session
    setAskForUsername(false)
    connectToSocketServer()
  }

  // Refs for remote video elements
  const remoteVideoRefs = useRef({});

  // Set srcObject for each remote video after rendering
  useEffect(() => {
    videos.forEach(v => {
      const ref = remoteVideoRefs.current[v.socketId];
      if (ref && v.stream && ref.srcObject !== v.stream) {
        ref.srcObject = v.stream;
      }
    });
  }, [videos]);

  return (
    <div>
      {askForUsername ? (
        <div className={styles.lobbyContainer}>
          <div className={styles.lobbyForm}>
            <h2 style={{ margin: 0, color: '#013' }}>Join The Meet</h2>
            <TextField id="outlined-basic" label="Username" value={username} onChange={e => setUsername(e.target.value)} variant="outlined" />
            <Button variant="contained" onClick={connect} style={{ width: 120 }}>Connect</Button>
            <Button variant="outlined" color="secondary" onClick={() => navigate('/')} style={{ width: 120 }}>Return</Button>
            <video ref={localVideoRef} autoPlay muted className={styles.lobbyVideoPreview} />
          </div>
        </div>
      ) : (
        <div className={styles.meetVideoContainer}>
          {showChat && (
            <div className={styles.chatRoom}>
              <div className={styles.chatContainer}>
                <h1>Chat</h1>
                <div className={styles.chattingDisplay}>
                  {messages.length ? messages.map((item, idx) => (
                    <div key={idx} style={{ marginBottom: 20 }}>
                      <p style={{ fontWeight: "bold" }}>{item.sender}</p>
                      <p>{item.data}</p>
                    </div>
                  )) : <p>No Messages Yet</p>}
                </div>
                <div className={styles.chattingArea}>
                  <TextField value={message} onChange={(e) => setMessage(e.target.value)} label="Enter Your chat" variant="outlined" />
                  <Button variant='contained' onClick={sendMessage}>Send</Button>
                </div>
              </div>
            </div>
          )}

          <div className={styles.buttonContainers}>
            <IconButton onClick={handleVideo} style={{ color: "white" }}>
              {videoEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
            </IconButton>
            <IconButton onClick={handleEndCall} style={{ color: "red" }}>
              <CallEndIcon />
            </IconButton>
            <IconButton onClick={handleAudio} style={{ color: "white" }}>
              {audioEnabled ? <MicIcon /> : <MicOffIcon />}
            </IconButton>

            {screenAvailable && <IconButton onClick={handleScreen} style={{ color: "white" }}>
              {screenEnabled ? <StopScreenShareIcon /> : <ScreenShareIcon />}
            </IconButton>}

            <Badge badgeContent={newMessages} max={999} color='secondary'>
              <IconButton onClick={() => { setShowChat(s => !s); setNewMessages(0); }} style={{ color: "white" }}>
                <ChatIcon />
              </IconButton>
            </Badge>
          </div>

          <video
            className={styles.meetUserVideo}
            ref={localVideoRef}
            autoPlay
            muted
            style={screenEnabled ? { width: 600, height: 400 } : {}}
          />

          <div className={styles.conferenceView}>
            {(() => {
              // Check if any remote video is a screen share
              const screenShareVideo = videos.find(v => v.isScreenSharing);
              // Get this user's socket id
              const mySocketId = socketIdRef.current;
              // If the screen share is from another user, show only that video enlarged
              if (screenShareVideo && screenShareVideo.socketId !== mySocketId) {
                return (
                  <div key={screenShareVideo.socketId}>
                    <video
                      data-socket={screenShareVideo.socketId}
                      ref={ref => {
                        remoteVideoRefs.current[screenShareVideo.socketId] = ref;
                      }}
                      autoPlay
                      playsInline
                      style={{ width: 600, height: 400 }}
                    />
                  </div>
                );
              } else {
                // No screen share or sharing user: show all videos as normal
                return videos.map(v => (
                  <div key={v.socketId}>
                    <video
                      data-socket={v.socketId}
                      ref={ref => {
                        remoteVideoRefs.current[v.socketId] = ref;
                      }}
                      autoPlay
                      playsInline
                      style={{ width: 240 }}
                    />
                  </div>
                ));
              }
            })()}
          </div>
        </div>
      )}
    </div>
  )
}
