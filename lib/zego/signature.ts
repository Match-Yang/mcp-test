import crypto from 'crypto';

/**
 * 生成 ZEGO 服务端 API 签名
 * Signature = md5(AppId + SignatureNonce + ServerSecret + Timestamp)
 */
export function generateSignature(
  appId: number,
  signatureNonce: string,
  serverSecret: string,
  timestamp: number
): string {
  const str = `${appId}${signatureNonce}${serverSecret}${timestamp}`;
  return crypto.createHash('md5').update(str).digest('hex');
}

/**
 * 生成 16 位随机字符串 (8 字节随机数的 hex 编码)
 */
export function generateNonce(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * 生成公共请求参数
 */
export function generateCommonParams(appId: number, serverSecret: string) {
  const signatureNonce = generateNonce();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = generateSignature(appId, signatureNonce, serverSecret, timestamp);

  return {
    AppId: appId,
    SignatureNonce: signatureNonce,
    Timestamp: timestamp,
    Signature: signature,
    SignatureVersion: '2.0',
  };
}

