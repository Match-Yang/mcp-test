import { NextResponse } from 'next/server';
import { deleteAgentInstance } from '@/lib/zego';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { agentInstanceId } = body;

    if (!agentInstanceId) {
      return NextResponse.json(
        { code: -1, message: 'agentInstanceId is required' },
        { status: 400 }
      );
    }

    const result = await deleteAgentInstance(agentInstanceId);
    console.log('Delete agent instance result:', result);

    return NextResponse.json({
      code: result.Code,
      message: result.Message || 'success',
    });
  } catch (error) {
    console.error('Stop call error:', error);
    return NextResponse.json(
      { code: -1, message: 'Failed to stop call' },
      { status: 500 }
    );
  }
}

