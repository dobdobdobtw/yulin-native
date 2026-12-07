#include "native_model.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

namespace yulin {

NativeModel::~NativeModel() { shutdown(); }

bool NativeModel::loadObj(SDL_Renderer* renderer, const char* path, const char* texturePath,
                          bool splitUvSeams) {
    shutdown();
    vertices_.clear();
    triangles_.clear();
    for (auto& bucket : renderOrderBuckets_) {
        bucket.order.clear();
        bucket.frame = static_cast<std::size_t>(-1);
        bucket.animationMode = -1;
        bucket.relativeYaw = 1000.0f;
    }
    hasUV_ = false;
    idleClip_ = {};
    walkClip_ = {};
    std::ifstream input(path);
    if (!input) return false;
    std::string line;
    minY_ = 1e9f;
    maxY_ = -1e9f;
    std::vector<std::array<float, 2>> uv;
    while (std::getline(input, line)) {
        std::istringstream stream(line);
        std::string type;
        stream >> type;
        if (type == "v") {
            Vertex vertex{};
            stream >> vertex.x >> vertex.y >> vertex.z;
            vertices_.push_back(vertex);
            minY_ = std::min(minY_, vertex.y);
            maxY_ = std::max(maxY_, vertex.y);
        } else if (type == "vt") {
            std::array<float, 2> coord{};
            stream >> coord[0] >> coord[1];
            uv.push_back(coord);
        } else if (type == "f") {
            std::array<int, 3> indices{};
            std::array<int, 3> uvIndices{};
            bool valid = true;
            for (int i = 0; i < 3; ++i) {
                std::string token;
                stream >> token;
                if (token.empty()) { valid = false; break; }
                const auto firstSlash = token.find('/');
                indices[i] = std::stoi(token.substr(0, firstSlash)) - 1;
                if (firstSlash != std::string::npos) {
                    const auto secondSlash = token.find('/', firstSlash + 1);
                    const std::string uvToken = token.substr(firstSlash + 1, secondSlash - firstSlash - 1);
                    uvIndices[i] = uvToken.empty() ? -1 : std::stoi(uvToken) - 1;
                } else {
                    uvIndices[i] = -1;
                }
            }
            if (valid && indices[0] >= 0 && indices[1] >= 0 && indices[2] >= 0) {
                if (splitUvSeams) {
                    // OBJ 允許同一位置頂點在不同面使用不同 UV。若直接把
                    // UV 寫回共享頂點，建築的屋簷與牆面會互相覆寫貼圖座標，
                    // 造成材質拉伸、混色；建築載入時把每個面角拆成獨立頂點。
                    std::array<int, 3> splitIndices{};
                    for (int i = 0; i < 3; ++i) {
                        Vertex copy = vertices_[indices[i]];
                        if (uvIndices[i] >= 0 && uvIndices[i] < static_cast<int>(uv.size())) {
                            copy.u = uv[uvIndices[i]][0];
                            copy.v = uv[uvIndices[i]][1];
                            hasUV_ = true;
                        }
                        splitIndices[i] = static_cast<int>(vertices_.size());
                        vertices_.push_back(copy);
                    }
                    triangles_.push_back({splitIndices[0], splitIndices[1], splitIndices[2]});
                    continue;
                }
                triangles_.push_back({indices[0], indices[1], indices[2]});
                for (int i = 0; i < 3; ++i) {
                    if (uvIndices[i] >= 0 && uvIndices[i] < static_cast<int>(uv.size()) && indices[i] < static_cast<int>(vertices_.size())) {
                        vertices_[indices[i]].u = uv[uvIndices[i]][0];
                        vertices_[indices[i]].v = uv[uvIndices[i]][1];
                        hasUV_ = true;
                    }
                }
            }
        }
    }
    if (renderer && texturePath) {
        SDL_Surface* surface = SDL_LoadBMP(texturePath);
        if (surface) {
            texture_ = SDL_CreateTextureFromSurface(renderer, surface);
            SDL_FreeSurface(surface);
            if (texture_) {
                SDL_SetTextureBlendMode(texture_, SDL_BLENDMODE_BLEND);
                SDL_SetTextureScaleMode(texture_, SDL_ScaleModeLinear);
            }
        }
    }
    return loaded();
}

bool NativeModel::loadAnimation(const char* path, bool walkingClip) {
    if (!path) return false;
    std::ifstream input(path, std::ios::binary);
    if (!input) return false;
    char magic[4]{};
    std::uint32_t version = 0;
    std::uint32_t vertexCount = 0;
    std::uint32_t frameCount = 0;
    float duration = 0.0f;
    input.read(magic, sizeof(magic));
    input.read(reinterpret_cast<char*>(&version), sizeof(version));
    input.read(reinterpret_cast<char*>(&vertexCount), sizeof(vertexCount));
    input.read(reinterpret_cast<char*>(&frameCount), sizeof(frameCount));
    input.read(reinterpret_cast<char*>(&duration), sizeof(duration));
    if (std::memcmp(magic, "NANI", 4) != 0 || version != 1 ||
        vertexCount != vertices_.size() || frameCount == 0 || duration <= 0.0f) return false;
    AnimationClip clip;
    clip.vertexCount = vertexCount;
    clip.frameCount = frameCount;
    clip.duration = duration;
    clip.frames.resize(static_cast<std::size_t>(vertexCount) * frameCount * 3);
    input.read(reinterpret_cast<char*>(clip.frames.data()),
               static_cast<std::streamsize>(clip.frames.size() * sizeof(float)));
    if (!input) return false;
    if (walkingClip) walkClip_ = std::move(clip);
    else idleClip_ = std::move(clip);
    return true;
}

void NativeModel::shutdown() {
    if (texture_) SDL_DestroyTexture(texture_);
    texture_ = nullptr;
    vertices_.clear();
    triangles_.clear();
    for (auto& bucket : renderOrderBuckets_) {
        bucket.order.clear();
        bucket.frame = static_cast<std::size_t>(-1);
        bucket.animationMode = -1;
        bucket.relativeYaw = 1000.0f;
    }
    hasUV_ = false;
    idleClip_ = {};
    walkClip_ = {};
}

void NativeModel::render(SDL_Renderer* renderer, int width, int height, int horizon, float fov,
                         float cameraX, float cameraY, float yaw, float pitch, float modelX, float modelY,
                         float modelYaw, Uint8 r, Uint8 g, Uint8 b,
                         int animationMode, float timeSeconds, float worldHeight) const {
    if (!renderer || !loaded() || maxY_ <= minY_) return;
    const float forwardX = std::sin(yaw);
    const float forwardY = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightY = std::sin(yaw);
    const float pitchCos = std::cos(pitch);
    const float pitchSin = std::sin(pitch);
    const float dx = modelX - cameraX;
    const float dy = modelY - cameraY;
    const float depth = dx * forwardX + dy * forwardY;
    constexpr float modelNearClip = 0.75f;
    if (depth <= modelNearClip || depth > maxDistance_) return;
    const float lateral = dx * rightX + dy * rightY;
    const float projection = static_cast<float>(height) * 0.44f;
    const float modelScale = worldHeight / (maxY_ - minY_);
    (void)horizon;
    const AnimationClip* clip = nullptr;
    if (animationMode == 2 && walkClip_.frameCount > 0) clip = &walkClip_;
    else if (idleClip_.frameCount > 0) clip = &idleClip_;
    const std::size_t frame = clip
        ? static_cast<std::size_t>(std::fmod(std::max(0.0f, timeSeconds), clip->duration) /
                                   clip->duration * clip->frameCount) % clip->frameCount
        : 0;
    const bool skeletalAnimation = clip != nullptr;

    // 每個 NPC 的 modelYaw 不同，排序必須使用旋轉後的世界深度。
    // 以相對相機朝向分成 24 個 15 度桶，避免 300 名 NPC 每幀各自排序全部面片。
    constexpr float TwoPi = 6.283185307f;
    float relativeYaw = std::fmod(modelYaw - yaw, TwoPi);
    if (relativeYaw < 0.0f) relativeYaw += TwoPi;
    const int bucketIndex = std::clamp(static_cast<int>(relativeYaw / TwoPi * RenderOrderBucketCount),
                                       0, RenderOrderBucketCount - 1);
    auto& orderBucket = renderOrderBuckets_[bucketIndex];
    if (orderBucket.order.size() != triangles_.size() || orderBucket.frame != frame ||
        orderBucket.animationMode != animationMode) {
        orderBucket.order.resize(triangles_.size());
        for (std::size_t i = 0; i < orderBucket.order.size(); ++i) orderBucket.order[i] = i;
        orderBucket.relativeYaw = relativeYaw;
        // 將相機暫時視為 yaw=0；深度只取模型相對相機的角度。
        const float orderSin = std::sin(orderBucket.relativeYaw);
        const float orderCos = std::cos(orderBucket.relativeYaw);
        std::sort(orderBucket.order.begin(), orderBucket.order.end(), [&](std::size_t lhs, std::size_t rhs) {
            const auto depth = [&](std::size_t index) {
                const auto& triangle = triangles_[index];
                const auto localDepth = [&](int vertexIndex) {
                    float localX = vertices_[vertexIndex].x;
                    float localZ = vertices_[vertexIndex].z;
                    if (skeletalAnimation) {
                        const std::size_t offset = (frame * clip->vertexCount +
                                                    static_cast<std::size_t>(vertexIndex)) * 3;
                        localX = clip->frames[offset];
                        localZ = clip->frames[offset + 2];
                    }
                    // OBJ 的 X 軸是人物前後軸，+X 為臉部方向；Z 軸是左右展開軸。
                    // 相機 yaw=0 時，旋轉後深度為 x*cos(relative)-z*sin(relative)。
                    return localX * orderCos - localZ * orderSin;
                };
                return (localDepth(triangle.a) + localDepth(triangle.b) + localDepth(triangle.c)) / 3.0f;
            };
            return depth(lhs) > depth(rhs);
        });
        orderBucket.frame = frame;
        orderBucket.animationMode = animationMode;
    }
    static thread_local std::vector<SDL_Vertex> vertexBatch;
    static thread_local std::vector<int> indexBatch;
    static thread_local std::vector<std::uint8_t> vertexVisible;
    vertexBatch.resize(vertices_.size());
    vertexVisible.assign(vertices_.size(), 0);
    const float phase = timeSeconds * (animationMode == 2 ? 5.5f : 2.4f);
    constexpr float Pi = 3.1415926535f;
    const float correctedYaw = Pi * 0.5f - modelYaw;
    const float yawCos = std::cos(correctedYaw);
    const float yawSin = std::sin(correctedYaw);
    const Uint8 shade = static_cast<Uint8>(std::clamp(1.15f - depth * 0.045f, 0.45f, 1.0f) * 255.0f);
    for (std::size_t vertexIndex = 0; vertexIndex < vertices_.size(); ++vertexIndex) {
        const auto& v = vertices_[vertexIndex];
        float localX = v.x * modelScale;
        float localY = (v.y - minY_) * modelScale;
        float localZ = v.z * modelScale;
        if (skeletalAnimation) {
            const std::size_t offset = (frame * clip->vertexCount + vertexIndex) * 3;
            localX = clip->frames[offset] * modelScale;
            localY = (clip->frames[offset + 1] - minY_) * modelScale;
            localZ = clip->frames[offset + 2] * modelScale;
        }
        const float normalizedY = (v.y - minY_) / (maxY_ - minY_);
        if (humanoidPose_ && !skeletalAnimation && normalizedY > 0.43f && normalizedY < 0.76f && std::abs(localX) > 0.11f) {
            const float side = localX < 0.0f ? -1.0f : 1.0f;
            const float outer = std::abs(localX) - 0.11f;
            localX = side * (0.11f + outer * 0.28f);
            localY -= outer * 0.70f;
            if (animationMode == 2) {
                localY += std::sin(phase + side * 1.2f) * 0.035f;
                localZ += std::sin(phase + side * 1.2f) * 0.065f;
            }
        }
        if (animationMode == 1 && normalizedY > 0.38f && normalizedY < 0.78f && localX > 0.08f) {
            localY += 0.10f + std::sin(phase) * 0.035f;
            localZ += 0.08f + std::cos(phase) * 0.025f;
        } else if (animationMode == 2) {
            localY += std::sin(phase) * 0.045f;
            localZ += std::cos(phase) * 0.035f;
            if (normalizedY < 0.43f && std::abs(localX) > 0.035f)
                localZ += std::sin(phase + (localX < 0.0f ? Pi : 0.0f)) * 0.075f;
        } else if (animationMode == 3) {
            localY += std::sin(phase * 0.45f) * 0.018f;
            if (normalizedY > 0.72f) localZ += 0.025f;
        }
        const float rotatedX = localX * yawCos + localZ * yawSin;
        const float rotatedZ = -localX * yawSin + localZ * yawCos;
        const float horizontalDepth = depth + rotatedX * forwardX + rotatedZ * forwardY;
        const float viewDepth = horizontalDepth * pitchCos + (1.75f - localY) * pitchSin;
        if (viewDepth <= modelNearClip) continue;
        const float viewVertical = horizontalDepth * pitchSin - (1.75f - localY) * pitchCos;
        const float vertexLateral = lateral + rotatedX * rightX + rotatedZ * rightY;
        vertexBatch[vertexIndex].position.x = width * 0.5f + vertexLateral / viewDepth / std::tan(fov * 0.5f) * width * 0.5f;
        vertexBatch[vertexIndex].position.y = height * 0.5f - projection * viewVertical / viewDepth;
        vertexBatch[vertexIndex].color = SDL_Color{static_cast<Uint8>(r * shade / 255), static_cast<Uint8>(g * shade / 255), static_cast<Uint8>(b * shade / 255), 255};
        vertexBatch[vertexIndex].tex_coord = {v.u, v.v};
        vertexVisible[vertexIndex] = 1;
    }
    indexBatch.clear();
    if (indexBatch.capacity() < triangles_.size() * 3) indexBatch.reserve(triangles_.size() * 3);
    for (const std::size_t orderIndex : orderBucket.order) {
        const auto& triangle = triangles_[orderIndex];
        if (triangle.a < 0 || triangle.b < 0 || triangle.c < 0 ||
            triangle.a >= static_cast<int>(vertices_.size()) || triangle.b >= static_cast<int>(vertices_.size()) ||
            triangle.c >= static_cast<int>(vertices_.size()) || !vertexVisible[triangle.a] ||
            !vertexVisible[triangle.b] || !vertexVisible[triangle.c]) continue;
        indexBatch.push_back(triangle.a);
        indexBatch.push_back(triangle.b);
        indexBatch.push_back(triangle.c);
    }
    if (!indexBatch.empty()) SDL_RenderGeometry(renderer, texture_ && hasUV_ ? texture_ : nullptr,
                                                vertexBatch.data(), static_cast<int>(vertexBatch.size()),
                                                indexBatch.data(), static_cast<int>(indexBatch.size()));
}

} // namespace yulin
