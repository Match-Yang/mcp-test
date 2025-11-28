package com.example.aiagent;

import android.Manifest;
import android.os.Bundle;
import android.util.Log;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.textfield.TextInputEditText;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;

import im.zego.zegoexpress.ZegoExpressEngine;
import im.zego.zegoexpress.callback.IZegoEventHandler;
import im.zego.zegoexpress.constants.ZegoAECMode;
import im.zego.zegoexpress.constants.ZegoANSMode;
import im.zego.zegoexpress.constants.ZegoAudioDeviceMode;
import im.zego.zegoexpress.constants.ZegoScenario;
import im.zego.zegoexpress.constants.ZegoUpdateType;
import im.zego.zegoexpress.entity.ZegoEngineConfig;
import im.zego.zegoexpress.entity.ZegoEngineProfile;
import im.zego.zegoexpress.entity.ZegoRoomConfig;
import im.zego.zegoexpress.entity.ZegoStream;
import im.zego.zegoexpress.entity.ZegoUser;

public class MainActivity extends AppCompatActivity {
    private static final String TAG = "MainActivity";

    private TextView tvStatus;
    private Button btnCall;
    private Button btnMute;
    private TextInputEditText etServerUrl;

    private ApiService apiService;
    private ZegoExpressEngine engine;

    private boolean isInCall = false;
    private boolean isMuted = false;
    private String currentRoomId;
    private String currentUserId;
    private String currentUserStreamId;
    private String currentAgentInstanceId;

    // 权限请求
    private final ActivityResultLauncher<String> requestPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), isGranted -> {
                if (isGranted) {
                    Log.d(TAG, "录音权限已授予");
                } else {
                    Toast.makeText(this, "需要录音权限才能使用语音通话", Toast.LENGTH_LONG).show();
                }
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        initViews();
        initApiService();
        requestPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO);
    }

    private void initViews() {
        tvStatus = findViewById(R.id.tvStatus);
        btnCall = findViewById(R.id.btnCall);
        btnMute = findViewById(R.id.btnMute);
        etServerUrl = findViewById(R.id.etServerUrl);

        btnCall.setOnClickListener(v -> {
            if (!isInCall) {
                startCall();
            } else {
                stopCall();
            }
        });

        btnMute.setOnClickListener(v -> toggleMute());
    }

    private void initApiService() {
        String serverUrl = etServerUrl.getText() != null ?
                etServerUrl.getText().toString() : "http://10.0.2.2:3000";
        apiService = new ApiService(serverUrl);
    }

    private void startCall() {
        String serverUrl = etServerUrl.getText() != null ?
                etServerUrl.getText().toString() : "http://10.0.2.2:3000";
        apiService.setBaseUrl(serverUrl);

        updateStatus("连接中...");
        btnCall.setEnabled(false);

        // 生成 ID
        String ts = Long.toString(System.currentTimeMillis(), 36);
        currentRoomId = "room" + ts;
        currentUserId = "user" + ts;
        currentUserStreamId = "us" + ts;
        String agentUserId = "agent" + ts;
        String agentStreamId = "as" + ts;

        // 1. 初始化引擎
        initZegoEngine();

        // 2. 获取 Token
        apiService.getToken(currentUserId, new ApiService.ApiCallback<String>() {
            @Override
            public void onSuccess(String token) {
                // 3. 登录房间并推流
                loginRoomAndPublish(token, agentUserId, agentStreamId);
            }

            @Override
            public void onError(String error) {
                handleError("获取 Token 失败: " + error);
            }
        });
    }

    private void initZegoEngine() {
        // 配置引擎
        ZegoEngineConfig config = new ZegoEngineConfig();
        HashMap<String, String> advanceConfig = new HashMap<>();
        advanceConfig.put("set_audio_volume_ducking_mode", "1"); // 音量闪避
        advanceConfig.put("enable_rnd_volume_adaptive", "true"); // 播放音量自适应
        config.advancedConfig = advanceConfig;
        ZegoExpressEngine.setEngineConfig(config);

        // 创建引擎
        ZegoEngineProfile profile = new ZegoEngineProfile();
        profile.appID = ZegoConfig.APP_ID;
        profile.scenario = ZegoScenario.HIGH_QUALITY_CHATROOM;
        profile.application = getApplication();
        engine = ZegoExpressEngine.createEngine(profile, new IZegoEventHandler() {
            @Override
            public void onRoomStreamUpdate(String roomID, ZegoUpdateType updateType,
                                           ArrayList<ZegoStream> streamList, JSONObject extendedData) {
                Log.d(TAG, "onRoomStreamUpdate: " + updateType + ", streams: " + streamList.size());
                if (updateType == ZegoUpdateType.ADD) {
                    for (ZegoStream stream : streamList) {
                        Log.d(TAG, "Playing stream: " + stream.streamID);
                        engine.startPlayingStream(stream.streamID);
                    }
                }
            }
        });

        // 设置音频模式
        engine.setAudioDeviceMode(ZegoAudioDeviceMode.GENERAL);

        // 开启 3A 处理
        engine.enableAEC(true);
        engine.setAECMode(ZegoAECMode.AI_BALANCED); // AI 回声消除
        engine.enableAGC(true);
        engine.enableANS(true);
        engine.setANSMode(ZegoANSMode.MEDIUM);
    }

    private void loginRoomAndPublish(String token, String agentUserId, String agentStreamId) {
        ZegoRoomConfig roomConfig = new ZegoRoomConfig();
        roomConfig.isUserStatusNotify = true;
        roomConfig.token = token;

        ZegoUser user = new ZegoUser(currentUserId, currentUserId);

        // 登录房间
        engine.loginRoom(currentRoomId, user, roomConfig, (errorCode, extendedData) -> {
            Log.d(TAG, "loginRoom result: " + errorCode);
            if (errorCode != 0) {
                handleError("登录房间失败: " + errorCode);
                return;
            }

            // 开始推流
            engine.startPublishingStream(currentUserStreamId);
            engine.muteMicrophone(false);
            Log.d(TAG, "Started publishing stream: " + currentUserStreamId);

            // 创建智能体实例
            createAgentInstance(agentUserId, agentStreamId);
        });
    }

    private void createAgentInstance(String agentUserId, String agentStreamId) {
        apiService.startCall(currentRoomId, currentUserId, currentUserStreamId,
                agentUserId, agentStreamId, new ApiService.ApiCallback<ApiService.StartCallResult>() {
            @Override
            public void onSuccess(ApiService.StartCallResult result) {
                Log.d(TAG, "Agent instance created: " + result.agentInstanceId);
                currentAgentInstanceId = result.agentInstanceId;
                isInCall = true;
                updateStatus("通话中");
                btnCall.setText(R.string.stop_call);
                btnCall.setEnabled(true);
                btnMute.setEnabled(true);
            }

            @Override
            public void onError(String error) {
                handleError("创建智能体失败: " + error);
            }
        });
    }

    private void stopCall() {
        updateStatus("正在结束...");
        btnCall.setEnabled(false);
        btnMute.setEnabled(false);

        // 停止推流
        if (engine != null) {
            engine.stopPublishingStream();
            engine.logoutRoom();
        }

        // 通知服务端删除智能体实例
        if (currentAgentInstanceId != null) {
            apiService.stopCall(currentAgentInstanceId, new ApiService.ApiCallback<Void>() {
                @Override
                public void onSuccess(Void result) {
                    cleanupCall();
                }

                @Override
                public void onError(String error) {
                    Log.e(TAG, "Stop call error: " + error);
                    cleanupCall();
                }
            });
        } else {
            cleanupCall();
        }
    }

    private void cleanupCall() {
        // 销毁引擎
        if (engine != null) {
            ZegoExpressEngine.destroyEngine(null);
            engine = null;
        }

        isInCall = false;
        isMuted = false;
        currentAgentInstanceId = null;

        updateStatus("准备就绪");
        btnCall.setText(R.string.start_call);
        btnCall.setEnabled(true);
        btnMute.setText(R.string.mute);
    }

    private void toggleMute() {
        if (engine == null) return;

        isMuted = !isMuted;
        engine.muteMicrophone(isMuted);
        btnMute.setText(isMuted ? R.string.unmute : R.string.mute);
    }

    private void updateStatus(String status) {
        runOnUiThread(() -> tvStatus.setText(status));
    }

    private void handleError(String error) {
        Log.e(TAG, error);
        runOnUiThread(() -> {
            updateStatus("错误: " + error);
            btnCall.setEnabled(true);
            btnCall.setText(R.string.start_call);
            Toast.makeText(this, error, Toast.LENGTH_LONG).show();
        });
        cleanupCall();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (isInCall) {
            stopCall();
        }
    }
}

