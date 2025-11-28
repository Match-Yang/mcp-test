import { NextResponse } from 'next/server';
import { generateToken04, zegoConfig } from '@/lib/zego';

export async function POST(request: Request) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { code: -1, message: 'userId is required' },
        { status: 400 }
      );
    }

    // Token 有效期 24 小时
    const effectiveTimeInSeconds = 60 * 60 * 24;
    const token = generateToken04(
      zegoConfig.appId,
      userId,
      zegoConfig.serverSecret,
      effectiveTimeInSeconds
    );

    return NextResponse.json({
      code: 0,
      message: 'success',
      data: { token },
    });
  } catch (error) {
    console.error('Generate token error:', error);
    return NextResponse.json(
      { code: -1, message: 'Failed to generate token' },
      { status: 500 }
    );
  }
}

