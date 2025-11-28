'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

// 动态导入 ZEGO SDK (仅客户端)
let ZegoExpressEngine: typeof import('zego-express-engine-webrtc').ZegoExpressEngine | null = null;
if (typeof window !== 'undefined') {
  import('zego-express-engine-webrtc').then((module) => {
    ZegoExpressEngine = module.ZegoExpressEngine;
  });
}

type ZegoEngineInstance = InstanceType<typeof import('zego-express-engine-webrtc').ZegoExpressEngine>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ZegoLocalStream = any;

interface CallState {
  status: 'idle' | 'connecting' | 'connected' | 'error';
  error?: string;
}

interface AIAgentCallProps {
  appId: number;
  server: string;
}

export default function AIAgentCall({ appId, server }: AIAgentCallProps) {
  const [callState, setCallState] = useState<CallState>({ status: 'idle' });
  const [isMuted, setIsMuted] = useState(false);

  const engineRef = useRef<ZegoEngineInstance | null>(null);
  const localStreamRef = useRef<ZegoLocalStream | null>(null);
  const agentInstanceIdRef = useRef<string | null>(null);
  const roomIdRef = useRef<string>('');
  const userIdRef = useRef<string>('');
  const userStreamIdRef = useRef<string>('');

  // 获取 Token
  const getToken = async (userId: string): Promise<string> => {
    const res = await fetch('/api/aiagent/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    if (data.code !== 0) throw new Error(data.message);
    return data.data.token;
  };

  // 通知后台开始通话
  const startCall = async (params: {
    roomId: string;
    userId: string;
    userStreamId: string;
    agentUserId: string;
    agentStreamId: string;
  }) => {
    const res = await fetch('/api/aiagent/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return res.json();
  };

  // 通知后台停止通话
  const stopCall = async (agentInstanceId: string) => {
    const res = await fetch('/api/aiagent/stop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentInstanceId }),
    });
    return res.json();
  };

  // 开始通话
  const handleStart = useCallback(async () => {
    if (!ZegoExpressEngine) {
      setCallState({ status: 'error', error: 'SDK 未加载' });
      return;
    }

    try {
      setCallState({ status: 'connecting' });

      // 生成短 ID (符合 ZEGO API 要求: 仅数字+字母+_-，userId <= 32字符)
      const ts = Date.now().toString(36);
      const roomId = `room${ts}`;
      const userId = `user${ts}`;
      const userStreamId = `us${ts}`;
      const agentUserId = `agent${ts}`;
      const agentStreamId = `as${ts}`;

      roomIdRef.current = roomId;
      userIdRef.current = userId;
      userStreamIdRef.current = userStreamId;

      // 创建引擎
      const engine = new ZegoExpressEngine(appId, server);
      engineRef.current = engine;

      // 获取 Token
      const token = await getToken(userId);

      // 监听房间流更新 (智能体推流时会触发)
      engine.on('roomStreamUpdate', async (roomID, updateType, streamList) => {
        console.log('Room stream update:', updateType, streamList);
        if (updateType === 'ADD') {
          for (const stream of streamList) {
            try {
              console.log('Playing stream:', stream.streamID);
              await engine.startPlayingStream(stream.streamID);
            } catch (e) {
              console.error('Play stream error:', e);
            }
          }
        }
      });

      // 1. 先登录房间
      console.log('Logging into room:', roomId);
      await engine.loginRoom(roomId, token, { userID: userId, userName: userId });

      // 2. 创建并推送本地音频流
      console.log('Creating and publishing stream:', userStreamId);
      const localStream = await engine.createZegoStream({ camera: { video: false, audio: true } });
      localStreamRef.current = localStream;
      await engine.startPublishingStream(userStreamId, localStream);

      // 3. 用户已在房间并推流后，再创建智能体实例
      console.log('Creating agent instance...');
      const startResult = await startCall({
        roomId, userId, userStreamId, agentUserId, agentStreamId,
      });
      if (startResult.code !== 0) {
        throw new Error(startResult.message);
      }
      agentInstanceIdRef.current = startResult.data.agentInstanceId;
      console.log('Agent instance created:', startResult.data.agentInstanceId);

      setCallState({ status: 'connected' });
    } catch (error) {
      console.error('Start call error:', error);
      setCallState({ status: 'error', error: (error as Error).message });
    }
  }, [appId, server]);

  // 结束通话
  const handleStop = useCallback(async () => {
    try {
      // 停止推流
      if (engineRef.current && localStreamRef.current) {
        engineRef.current.stopPublishingStream(userStreamIdRef.current);
        engineRef.current.destroyStream(localStreamRef.current);
      }

      // 退出房间
      if (engineRef.current) {
        await engineRef.current.logoutRoom();
      }

      // 通知后台删除实例
      if (agentInstanceIdRef.current) {
        await stopCall(agentInstanceIdRef.current);
      }

      // 清理
      engineRef.current = null;
      localStreamRef.current = null;
      agentInstanceIdRef.current = null;

      setCallState({ status: 'idle' });
    } catch (error) {
      console.error('Stop call error:', error);
    }
  }, []);

  // 切换静音
  const handleToggleMute = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.muteMicrophone(!isMuted);
      setIsMuted(!isMuted);
    }
  }, [isMuted]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (callState.status === 'connected') {
        handleStop();
      }
    };
  }, [callState.status, handleStop]);

  return (
    <div className="flex flex-col items-center gap-6 p-8 bg-white dark:bg-zinc-900 rounded-2xl shadow-lg max-w-md mx-auto">
      <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
        AI Agent 语音通话
      </h2>

      {/* 状态指示 */}
      <div className="flex items-center gap-2">
        <span
          className={`w-3 h-3 rounded-full ${
            callState.status === 'connected'
              ? 'bg-green-500'
              : callState.status === 'connecting'
              ? 'bg-yellow-500 animate-pulse'
              : callState.status === 'error'
              ? 'bg-red-500'
              : 'bg-zinc-300'
          }`}
        />
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          {callState.status === 'idle' && '准备就绪'}
          {callState.status === 'connecting' && '连接中...'}
          {callState.status === 'connected' && '通话中'}
          {callState.status === 'error' && `错误: ${callState.error}`}
        </span>
      </div>

      {/* 控制按钮 */}
      <div className="flex gap-4">
        {callState.status === 'idle' && (
          <button
            onClick={handleStart}
            className="px-6 py-3 bg-green-500 hover:bg-green-600 text-white rounded-full font-medium transition-colors"
          >
            开始通话
          </button>
        )}

        {callState.status === 'connecting' && (
          <button
            disabled
            className="px-6 py-3 bg-zinc-400 text-white rounded-full font-medium cursor-not-allowed"
          >
            连接中...
          </button>
        )}

        {callState.status === 'connected' && (
          <>
            <button
              onClick={handleToggleMute}
              className={`px-6 py-3 rounded-full font-medium transition-colors ${
                isMuted
                  ? 'bg-yellow-500 hover:bg-yellow-600 text-white'
                  : 'bg-zinc-200 hover:bg-zinc-300 text-zinc-800'
              }`}
            >
              {isMuted ? '取消静音' : '静音'}
            </button>
            <button
              onClick={handleStop}
              className="px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-full font-medium transition-colors"
            >
              结束通话
            </button>
          </>
        )}

        {callState.status === 'error' && (
          <button
            onClick={() => setCallState({ status: 'idle' })}
            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-full font-medium transition-colors"
          >
            重试
          </button>
        )}
      </div>

      {/* 提示 */}
      <p className="text-xs text-zinc-500 text-center">
        点击开始通话后，您可以与 AI 助手进行语音对话
      </p>
    </div>
  );
}

