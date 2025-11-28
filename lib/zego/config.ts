// ZEGO 配置

export const zegoConfig = {
  // 服务端配置
  appId: Number(process.env.ZEGO_APP_ID),
  serverSecret: process.env.ZEGO_SERVER_SECRET || '',
  
  // AIAgent API 配置
  aiAgentApiUrl: process.env.AIAGENT_API_URL || 'https://aigc-aiagent-api.zegotech.cn',
  
  // LLM 配置
  llm: {
    url: process.env.AIAGENT_LLM_URL || 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    apiKey: process.env.AIAGENT_LLM_API_KEY || 'zego_test',
    model: process.env.AIAGENT_LLM_MODEL || 'doubao-1-5-pro-32k-250115',
  },
  
  // TTS 配置
  tts: {
    vendor: process.env.AIAGENT_TTS_VENDOR || 'ByteDance',
    params: {
      app: {
        appid: process.env.AIAGENT_TTS_APPID || 'zego_test',
        token: process.env.AIAGENT_TTS_TOKEN || 'zego_test',
        cluster: process.env.AIAGENT_TTS_CLUSTER || 'volcano_tts',
      },
      audio: {
        voice_type: process.env.AIAGENT_TTS_VOICE_TYPE || 'zh_female_wanwanxiaohe_moon_bigtts',
      },
    },
  },
};

// 客户端公开配置
export const publicZegoConfig = {
  appId: Number(process.env.NEXT_PUBLIC_ZEGO_APP_ID),
  server: process.env.NEXT_PUBLIC_ZEGO_SERVER || '',
};

