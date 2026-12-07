#include "native_model.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace yulin {

NativeModel::~NativeModel() { shutdown(); }

bool NativeModel::loadObj(SDL_Renderer* renderer, const char* path, const char* texturePath) {
    shutdown();
    vertices_.clear();
    triangles_.clear();
    hasUV_ = false;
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

void NativeModel::shutdown() {
    if (texture_) SDL_DestroyTexture(texture_);
    texture_ = nullptr;
    vertices_.clear();
    triangles_.clear();
    hasUV_ = false;
}

void NativeModel::render(SDL_Renderer* renderer, int width, int height, int horizon, float fov,
                         float cameraX, float cameraY, float yaw, float modelX, float modelY,
                         Uint8 r, Uint8 g, Uint8 b, int animationMode, float timeSeconds) const {
    if (!renderer || !loaded() || maxY_ <= minY_) return;
    const float forwardX = std::sin(yaw);
    const float forwardY = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightY = std::sin(yaw);
    const float dx = modelX - cameraX;
    const float dy = modelY - cameraY;
    const float depth = dx * forwardX + dy * forwardY;
    if (depth <= 0.35f || depth > 28.0f) return;
    const float lateral = dx * rightX + dy * rightY;
    const float projection = static_cast<float>(height) * 0.44f;
    const float modelScale = 1.72f / (maxY_ - minY_);
    const float groundY = static_cast<float>(horizon) + projection / depth;

    // 先把整個 NPC 的三角形放入一個連續 vertex buffer，最後只提交一次。
    // 舊版每個三角形呼叫一次 SDL_RenderGeometry，300 名 NPC 會造成大量 draw call。
    struct PendingTriangle { SDL_Vertex vertices[3]{}; float depth{}; };
    static thread_local std::vector<PendingTriangle> pending;
    static thread_local std::vector<SDL_Vertex> batch;
    pending.clear();
    batch.clear();
    if (pending.capacity() < triangles_.size()) pending.reserve(triangles_.size());
    if (batch.capacity() < triangles_.size() * 3) batch.reserve(triangles_.size() * 3);
    for (const auto& triangle : triangles_) {
        const int ids[3] = {triangle.a, triangle.b, triangle.c};
        SDL_Vertex screen[3]{};
        bool visible = true;
        float triangleDepth = 0.0f;
        for (int i = 0; i < 3; ++i) {
            if (ids[i] < 0 || ids[i] >= static_cast<int>(vertices_.size())) { visible = false; break; }
            const auto& v = vertices_[ids[i]];
            float localX = v.x * modelScale;
            float localY = (v.y - minY_) * modelScale;
            float localZ = v.z * modelScale;
            const float normalizedY = (v.y - minY_) / (maxY_ - minY_);
            const float phase = timeSeconds * (animationMode == 2 ? 5.5f : 2.4f);
            if (animationMode == 1 && normalizedY > 0.38f && normalizedY < 0.78f && localX > 0.08f) {
                localY += 0.10f + std::sin(phase) * 0.035f;
                localZ += 0.08f + std::cos(phase) * 0.025f;
            } else if (animationMode == 2) {
                localY += std::sin(phase) * 0.045f;
                localZ += std::cos(phase) * 0.035f;
            } else if (animationMode == 3) {
                localY += std::sin(phase * 0.45f) * 0.018f;
                if (normalizedY > 0.72f) localZ += 0.025f;
            }
            const float vertexDepth = depth + localX * forwardX + localZ * forwardY;
            if (vertexDepth <= 0.2f) { visible = false; break; }
            triangleDepth += vertexDepth;
            const float vertexLateral = lateral + localX * rightX + localZ * rightY;
            screen[i].position.x = width * 0.5f + vertexLateral / vertexDepth / std::tan(fov * 0.5f) * width * 0.5f;
            screen[i].position.y = groundY - localY * projection / vertexDepth;
            const Uint8 shade = static_cast<Uint8>(std::clamp(1.15f - depth * 0.045f, 0.45f, 1.0f) * 255.0f);
            screen[i].color = SDL_Color{static_cast<Uint8>(r * shade / 255), static_cast<Uint8>(g * shade / 255), static_cast<Uint8>(b * shade / 255), 255};
            screen[i].tex_coord = {v.u, v.v};
        }
        if (visible) {
            pending.push_back({{screen[0], screen[1], screen[2]},
                               triangleDepth / 3.0f});
        }
    }
    // SDL_RenderGeometry 沒有深度緩衝；由遠到近畫面可避免人體三角面互相覆蓋成雜訊。
    std::sort(pending.begin(), pending.end(), [](const PendingTriangle& a, const PendingTriangle& b) {
        return a.depth < b.depth;
    });
    batch.reserve(pending.size() * 3);
    for (const auto& triangle : pending) {
        batch.push_back(triangle.vertices[0]);
        batch.push_back(triangle.vertices[1]);
        batch.push_back(triangle.vertices[2]);
    }
    if (!batch.empty()) SDL_RenderGeometry(renderer, texture_ && hasUV_ ? texture_ : nullptr,
                                           batch.data(), static_cast<int>(batch.size()), nullptr, 0);
}

} // namespace yulin
