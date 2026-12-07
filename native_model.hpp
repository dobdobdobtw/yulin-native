#pragma once

#include <SDL2/SDL.h>

#include <array>
#include <string>
#include <vector>

namespace yulin {

class NativeModel {
public:
    ~NativeModel();
    bool loadObj(SDL_Renderer* renderer, const char* path, const char* texturePath,
                 bool splitUvSeams = false);
    bool loadAnimation(const char* path, bool walkingClip);
    void shutdown();
    void setHumanoidPose(bool enabled) { humanoidPose_ = enabled; }
    void setMaxDistance(float distance) { maxDistance_ = distance; }
    bool loaded() const { return !vertices_.empty() && !triangles_.empty(); }
    void render(SDL_Renderer* renderer, int width, int height, int horizon, float fov,
                float cameraX, float cameraY, float yaw, float pitch, float modelX, float modelY,
                float modelYaw, Uint8 r, Uint8 g, Uint8 b,
                int animationMode, float timeSeconds, float worldHeight = 1.72f) const;

private:
    struct Vertex { float x{}, y{}, z{}, u{}, v{}; };
    struct Triangle { int a{}, b{}, c{}; };
    std::vector<Vertex> vertices_;
    std::vector<Triangle> triangles_;
    SDL_Texture* texture_{nullptr};
    float minY_{0.0f};
    float maxY_{1.0f};
    float maxDistance_{28.0f};
    bool humanoidPose_{true};
    bool hasUV_{false};
    struct AnimationClip {
        std::vector<float> frames;
        std::size_t vertexCount{0};
        std::size_t frameCount{0};
        float duration{0.0f};
    } idleClip_, walkClip_;
    // SDL2 沒有 depth buffer；每個 NPC 的 modelYaw 不同，不能共用同一份面片順序。
    struct RenderOrderBucket {
        std::vector<std::size_t> order;
        std::size_t frame{static_cast<std::size_t>(-1)};
        int animationMode{-1};
        float relativeYaw{1000.0f};
    };
    static constexpr int RenderOrderBucketCount = 24;
    mutable std::array<RenderOrderBucket, RenderOrderBucketCount> renderOrderBuckets_{};
};

} // namespace yulin
