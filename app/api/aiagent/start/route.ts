import { NextResponse } from 'next/server';
import { registerAgent, createAgentInstance } from '@/lib/zego';

// 简单存储当前实例 ID (生产环境应使用数据库)
let currentAgentInstanceId: string | null = null;

// 默认智能体配置
const AGENT_ID = process.env.AGENT_ID || 'aiagent001';
const AGENT_NAME = process.env.AGENT_NAME || 'AI助手';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { roomId, userId, userStreamId, agentUserId, agentStreamId } = body;

    // 使用传入的参数或默认值
    const room = roomId || 'room001';
    const user = userId || 'user001';
    const userStream = userStreamId || 'userStream001';
    const agentUser = agentUserId || 'agent001';
    const agentStream = agentStreamId || 'agentStream001';

    // 1. 尝试注册智能体 (如果已注册会返回错误码 410001008，可忽略)
    try {
      const registerResult = await registerAgent(AGENT_ID, AGENT_NAME);
      console.log('Register agent result:', registerResult);
    } catch (error) {
      console.log('Register agent (may already exist):', error);
    }

    // 2. 创建智能体实例
    const rtcInfo = {
      RoomId: room,
      AgentStreamId: agentStream,
      AgentUserId: agentUser,
      UserStreamId: userStream,
      UserUserId: user,
    };

    const instanceResult = await createAgentInstance(AGENT_ID, user, rtcInfo);
    console.log('Create agent instance result:', instanceResult);

    if (instanceResult.Code !== 0) {
      return NextResponse.json({
        code: instanceResult.Code,
        message: instanceResult.Message,
      });
    }

    currentAgentInstanceId = instanceResult.Data.AgentInstanceId;

    return NextResponse.json({
      code: 0,
      message: 'success',
      data: {
        agentInstanceId: currentAgentInstanceId,
        roomId: room,
        userId: user,
        userStreamId: userStream,
        agentUserId: agentUser,
        agentStreamId: agentStream,
      },
    });
  } catch (error) {
    console.error('Start call error:', error);
    return NextResponse.json(
      { code: -1, message: 'Failed to start call' },
      { status: 500 }
    );
  }
}

// 导出当前实例 ID 供 stop 接口使用
export function getCurrentAgentInstanceId() {
  return currentAgentInstanceId;
}

export function clearCurrentAgentInstanceId() {
  currentAgentInstanceId = null;
}

