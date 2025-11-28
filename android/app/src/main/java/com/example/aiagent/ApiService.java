package com.example.aiagent;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.gson.Gson;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;

/**
 * API 服务类 - 与 Next.js 服务端通信
 */
public class ApiService {
    private static final String TAG = "ApiService";
    private static final MediaType JSON = MediaType.parse("application/json; charset=utf-8");
    
    private final OkHttpClient client;
    private final Gson gson;
    private final Handler mainHandler;
    private String baseUrl;

    public ApiService(String baseUrl) {
        this.baseUrl = baseUrl;
        this.client = new OkHttpClient.Builder()
                .connectTimeout(30, TimeUnit.SECONDS)
                .readTimeout(30, TimeUnit.SECONDS)
                .writeTimeout(30, TimeUnit.SECONDS)
                .build();
        this.gson = new Gson();
        this.mainHandler = new Handler(Looper.getMainLooper());
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    /**
     * 获取 Token
     */
    public void getToken(String userId, ApiCallback<String> callback) {
        JsonObject body = new JsonObject();
        body.addProperty("userId", userId);

        Request request = new Request.Builder()
                .url(baseUrl + "/api/aiagent/token")
                .post(RequestBody.create(gson.toJson(body), JSON))
                .build();

        client.newCall(request).enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException e) {
                Log.e(TAG, "getToken failed", e);
                runOnMain(() -> callback.onError("网络请求失败: " + e.getMessage()));
            }

            @Override
            public void onResponse(Call call, Response response) throws IOException {
                handleResponse(response, callback, json -> {
                    if (json.get("code").getAsInt() != 0) {
                        throw new Exception(json.get("message").getAsString());
                    }
                    return json.getAsJsonObject("data").get("token").getAsString();
                });
            }
        });
    }

    /**
     * 开始通话 - 通知服务端创建智能体实例
     */
    public void startCall(String roomId, String userId, String userStreamId,
                          String agentUserId, String agentStreamId, ApiCallback<StartCallResult> callback) {
        JsonObject body = new JsonObject();
        body.addProperty("roomId", roomId);
        body.addProperty("userId", userId);
        body.addProperty("userStreamId", userStreamId);
        body.addProperty("agentUserId", agentUserId);
        body.addProperty("agentStreamId", agentStreamId);

        Request request = new Request.Builder()
                .url(baseUrl + "/api/aiagent/start")
                .post(RequestBody.create(gson.toJson(body), JSON))
                .build();

        client.newCall(request).enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException e) {
                Log.e(TAG, "startCall failed", e);
                runOnMain(() -> callback.onError("网络请求失败: " + e.getMessage()));
            }

            @Override
            public void onResponse(Call call, Response response) throws IOException {
                handleResponse(response, callback, json -> {
                    if (json.get("code").getAsInt() != 0) {
                        throw new Exception(json.get("message").getAsString());
                    }
                    JsonObject data = json.getAsJsonObject("data");
                    return new StartCallResult(data.get("agentInstanceId").getAsString());
                });
            }
        });
    }

    /**
     * 结束通话 - 通知服务端删除智能体实例
     */
    public void stopCall(String agentInstanceId, ApiCallback<Void> callback) {
        JsonObject body = new JsonObject();
        body.addProperty("agentInstanceId", agentInstanceId);

        Request request = new Request.Builder()
                .url(baseUrl + "/api/aiagent/stop")
                .post(RequestBody.create(gson.toJson(body), JSON))
                .build();

        client.newCall(request).enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException e) {
                Log.e(TAG, "stopCall failed", e);
                runOnMain(() -> callback.onError("网络请求失败: " + e.getMessage()));
            }

            @Override
            public void onResponse(Call call, Response response) throws IOException {
                handleResponse(response, callback, json -> null);
            }
        });
    }

    private <T> void handleResponse(Response response, ApiCallback<T> callback, 
                                    ResponseParser<T> parser) throws IOException {
        try {
            String body = response.body() != null ? response.body().string() : "";
            Log.d(TAG, "Response: " + body);
            JsonObject json = gson.fromJson(body, JsonObject.class);
            T result = parser.parse(json);
            runOnMain(() -> callback.onSuccess(result));
        } catch (Exception e) {
            Log.e(TAG, "Parse response failed", e);
            runOnMain(() -> callback.onError("解析响应失败: " + e.getMessage()));
        }
    }

    private void runOnMain(Runnable runnable) {
        mainHandler.post(runnable);
    }

    public interface ApiCallback<T> {
        void onSuccess(T result);
        void onError(String error);
    }

    private interface ResponseParser<T> {
        T parse(JsonObject json) throws Exception;
    }

    public static class StartCallResult {
        public final String agentInstanceId;
        public StartCallResult(String agentInstanceId) {
            this.agentInstanceId = agentInstanceId;
        }
    }
}

