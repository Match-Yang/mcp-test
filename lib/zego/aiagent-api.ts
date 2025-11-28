import { zegoConfig } from './config';
import { generateCommonParams } from './signature';

interface ApiResponse<T = unknown> {
  Code: number;
  Message: string;
  RequestId: string;
  Data: T;
}

interface RtcInfo {
  RoomId: string;
  AgentStreamId: string;
  AgentUserId: string;
  UserStreamId: string;
  UserUserId: string;
}

/**
 * 调用 ZEGO AIAgent API
 */
async function sendRequest<T>(action: string, body?: object): Promise<ApiResponse<T>> {
  const commonParams = generateCommonParams(zegoConfig.appId, zegoConfig.serverSecret);
  const queryParams = new URLSearchParams({
    Action: action,
    AppId: String(commonParams.AppId),
    SignatureNonce: commonParams.SignatureNonce,
    Timestamp: String(commonParams.Timestamp),
    Signature: commonParams.Signature,
    SignatureVersion: commonParams.SignatureVersion,
  });

  const url = `${zegoConfig.aiAgentApiUrl}?${queryParams.toString()}`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response.json();
}

/**
 * 注册智能体
 */
export async function registerAgent(agentId: string, agentName: string, systemPrompt?: string) {
  const body = {
    AgentId: agentId,
    Name: agentName,
    LLM: {
      Url: zegoConfig.llm.url,
      ApiKey: zegoConfig.llm.apiKey,
      Model: zegoConfig.llm.model,
      SystemPrompt: systemPrompt || '你是一个智能助手，请根据用户的问题回答。',
    },
    TTS: {
      Vendor: zegoConfig.tts.vendor,
      Params: zegoConfig.tts.params,
    },
  };
  return sendRequest<{ AgentId: string }>('RegisterAgent', body);
}

/**
 * 注销智能体
 */
export async function unregisterAgent(agentId: string) {
  return sendRequest('UnregisterAgent', { AgentId: agentId });
}

/**
 * 创建智能体实例
 */
export async function createAgentInstance(
  agentId: string,
  userId: string,
  rtcInfo: RtcInfo,
  messages?: Array<{ role: string; content: string }>
) {
  const body = {
    AgentId: agentId,
    UserId: userId,
    RTC: rtcInfo,
    MessageHistory: {
      SyncMode: 1,
      Messages: messages || [],
      WindowSize: 10,
    },
  };
  return sendRequest<{ AgentInstanceId: string }>('CreateAgentInstance', body);
}

/**
 * 删除智能体实例
 */
export async function deleteAgentInstance(agentInstanceId: string) {
  return sendRequest('DeleteAgentInstance', { AgentInstanceId: agentInstanceId });
}

/**
 * 查询智能体实例状态
 */
export async function queryAgentInstanceStatus(agentInstanceId: string) {
  return sendRequest('QueryAgentInstanceStatus', { AgentInstanceId: agentInstanceId });
}

/**
 * 获取智能体列表
 */
export async function listAgents() {
  return sendRequest<{ Agents: Array<{ AgentId: string; Name: string }> }>('ListAgents', {});
}

/**
 * 获取智能体详情
 */
export async function queryAgents(agentIds: string[]) {
  return sendRequest('QueryAgents', { AgentIds: agentIds });
}

