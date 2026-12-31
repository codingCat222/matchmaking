'use client';

import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getChatSocket } from '@/lib/socket';
import { playOutgoingDialTone, playRingtoneChime } from '@/lib/sounds';

export interface ActiveCallSession {
  conversationId: string;
  direction: 'outgoing' | 'incoming';
  callType: 'video' | 'audio';
  peerUserId: string;
  peerName: string;
  peerAvatar?: string | null;
  myUserId: string;
  myName: string;
  myAvatar?: string | null;
  incomingOffer?: RTCSessionDescriptionInit;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function VideoCallModal({
  session,
  onClose,
}: {
  session: ActiveCallSession;
  onClose: (summary?: { callType: 'video' | 'audio'; durationSeconds: number; outcome: 'completed' | 'missed' | 'cancelled' }) => void;
}) {
  const [status, setStatus] = useState<'ringing' | 'calling' | 'connected' | 'ended'>(
    session.direction === 'incoming' ? 'ringing' : 'calling',
  );
  const [error, setError] = useState('');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(session.callType === 'audio');
  const [seconds, setSeconds] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  const createPeerConnection = async (withVideo: boolean) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: withVideo,
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
      setStatus('connected');
    };

    const socket = getChatSocket();
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice_candidate', {
          conversationId: session.conversationId,
          targetUserId: session.peerUserId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setStatus('connected');
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        cleanup();
        onClose();
      }
    };

    return pc;
  };

  // Timer when connected
  useEffect(() => {
    if (status !== 'connected') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  // Ringtone interval when incoming call is ringing
  useEffect(() => {
    if (status !== 'ringing') return;
    playRingtoneChime();
    const id = setInterval(() => playRingtoneChime(), 2200);
    return () => clearInterval(id);
  }, [status]);

  // Outgoing WhatsApp-style calling dial tone while waiting for answer
  useEffect(() => {
    if (status !== 'calling') return;
    playOutgoingDialTone();
    const id = setInterval(() => playOutgoingDialTone(), 2800);
    return () => clearInterval(id);
  }, [status]);

  // Main WebRTC + Socket.IO lifecycle
  useEffect(() => {
    const socket = getChatSocket();
    socket.emit('join_conversation', { conversationId: session.conversationId });

    const startOutgoing = async () => {
      try {
        const pc = await createPeerConnection(session.callType === 'video');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit('call_offer', {
          conversationId: session.conversationId,
          fromUserId: session.myUserId,
          targetUserId: session.peerUserId,
          callerName: session.myName,
          callerAvatar: session.myAvatar,
          callType: session.callType,
          offer,
        });
      } catch (err: any) {
        setError(
          err?.message || 'Camera/microphone permission was denied. Please allow access to call.',
        );
      }
    };

    if (session.direction === 'outgoing') {
      startOutgoing();
    }

    const onCallAnswered = async (data: { conversationId: string; answer: RTCSessionDescriptionInit }) => {
      if (data.conversationId !== session.conversationId || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
        for (const c of pendingCandidatesRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
        }
        pendingCandidatesRef.current = [];
        setStatus('connected');
      } catch {
        // ignore
      }
    };

    const onIceCandidate = async (data: { conversationId: string; candidate: RTCIceCandidateInit }) => {
      if (data.conversationId !== session.conversationId) return;
      if (pcRef.current && pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
      } else {
        pendingCandidatesRef.current.push(data.candidate);
      }
    };

    const onRemoteEnd = (data: { conversationId: string }) => {
      if (data.conversationId !== session.conversationId) return;
      cleanup();
      onClose();
    };

    socket.on('call_answered', onCallAnswered);
    socket.on('ice_candidate', onIceCandidate);
    socket.on('call_ended', onRemoteEnd);
    socket.on('call_rejected', onRemoteEnd);

    return () => {
      socket.off('call_answered', onCallAnswered);
      socket.off('ice_candidate', onIceCandidate);
      socket.off('call_ended', onRemoteEnd);
      socket.off('call_rejected', onRemoteEnd);
      cleanup();
    };
  }, [session]);

  const handleAccept = async () => {
    if (!session.incomingOffer) return;
    try {
      const pc = await createPeerConnection(session.callType === 'video');
      await pc.setRemoteDescription(new RTCSessionDescription(session.incomingOffer));
      for (const c of pendingCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      }
      pendingCandidatesRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      getChatSocket().emit('call_answer', {
        conversationId: session.conversationId,
        targetUserId: session.peerUserId,
        answer,
      });
      setStatus('connected');
    } catch (err: any) {
      setError(
        err?.message || 'Camera/microphone permission was denied. Please allow access to answer.',
      );
    }
  };

  const handleDeclineOrEnd = () => {
    const socket = getChatSocket();
    const wasRinging = status === 'ringing';
    const wasConnected = status === 'connected';
    socket.emit(wasRinging ? 'call_reject' : 'call_end', {
      conversationId: session.conversationId,
      targetUserId: session.peerUserId,
    });
    cleanup();
    onClose({
      callType: session.callType,
      durationSeconds: seconds,
      outcome: wasConnected ? 'completed' : wasRinging ? 'missed' : 'cancelled',
    });
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCamera = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const formatDuration = (total: number) => {
    const mins = String(Math.floor(total / 60)).padStart(2, '0');
    const secs = String(total % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#13111C]/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl rounded-[32px] bg-white border border-[#6C5CE7]/25 overflow-hidden shadow-2xl">
        {/* Video Stage */}
        <div className="relative h-[440px] sm:h-[500px] bg-[#171525] flex items-center justify-center">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={`w-full h-full object-cover ${status === 'connected' && session.callType === 'video' ? 'block' : 'hidden'}`}
          />

          {/* Waiting / Audio-only Avatar View */}
          {(status !== 'connected' || session.callType === 'audio') && (
            <div className="text-center space-y-3 px-6">
              <img
                src={
                  session.peerAvatar ||
                  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300&auto=format&fit=crop&q=80'
                }
                alt={session.peerName}
                className="w-28 h-28 rounded-full object-cover mx-auto ring-4 ring-[#6C5CE7]"
              />
              <h2 className="text-xl font-extrabold text-white">{session.peerName}</h2>
              <p className="text-xs font-bold text-[#C4B5FD]">
                {status === 'ringing'
                  ? `Incoming ${session.callType} call...`
                  : status === 'calling'
                    ? `Calling (${session.callType})...`
                    : formatDuration(seconds)}
              </p>
              {error && (
                <p className="text-xs font-semibold text-rose-300 bg-rose-950/60 px-4 py-2 rounded-xl max-w-sm mx-auto">
                  {error}
                </p>
              )}
            </div>
          )}

          {/* Connected Duration Pill */}
          {status === 'connected' && (
            <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-black/60 text-white text-xs font-bold">
              {session.peerName} · {formatDuration(seconds)}
            </div>
          )}

          {/* Floating Self-View Picture-in-Picture */}
          {session.callType === 'video' && (
            <div className="absolute bottom-4 right-4 w-28 sm:w-36 h-36 sm:h-44 rounded-2xl overflow-hidden bg-[#252136] border-2 border-white shadow-xl">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${camOff ? 'hidden' : 'block'}`}
              />
              {camOff && (
                <div className="w-full h-full flex items-center justify-center text-white/60 text-xs font-bold">
                  Camera Off
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Controls Bar */}
        <div className="bg-white p-5 flex items-center justify-center gap-4">
          {status === 'ringing' ? (
            <>
              <button
                type="button"
                onClick={handleAccept}
                className="px-6 py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center gap-2"
              >
                <Phone className="w-4 h-4" /> Accept
              </button>
              <button
                type="button"
                onClick={handleDeclineOrEnd}
                className="px-6 py-3.5 rounded-full bg-rose-600 text-white font-bold text-sm hover:bg-rose-700 transition inline-flex items-center gap-2"
              >
                <PhoneOff className="w-4 h-4" /> Decline
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMic}
                aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                  micMuted
                    ? 'bg-[#171525] text-white'
                    : 'bg-[#F6F4FF] text-[#6C5CE7] hover:bg-[#ECE8FF]'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {session.callType === 'video' && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                    camOff
                      ? 'bg-[#171525] text-white'
                      : 'bg-[#F6F4FF] text-[#6C5CE7] hover:bg-[#ECE8FF]'
                  }`}
                >
                  {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              <button
                type="button"
                onClick={handleDeclineOrEnd}
                aria-label="End call"
                className="w-14 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 transition"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
