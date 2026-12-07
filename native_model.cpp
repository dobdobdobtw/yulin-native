#include "native_model.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <sstream>
#include <string>

namespace yulin {

bool NativeModel::loadObj(const char* path) {
    vertices_.clear();
    triangles_.clear();
    std::ifstream input(path);
    if (!input) return false;
    std::string line;
    minY_ = 1e9f;
    maxY_ = -1e9f;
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
        } else if (type == "f") {
            std::array<int, 3> indices{};
            bool valid = true;
            for (int& index : indices) {
                std::string token;
                stream >> token;
                if (token.empty()) { valid = false; break; }
                const auto slash = token.find('/');
                index = std::stoi(token.substr(0, slash)) - 1;
            }
            if (valid && indices[0] >= 0 && indices[1] >= 0 && indices[2] >= 0) {
                triangles_.push_back({indices[0], indices[1], indices[2]});
            }
        }
    }
    return loaded();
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
    if (depth <= 0.35f) return;
    const float lateral = dx * rightX + dy * rightY;
    const float projection = static_cast<float>(height) * 0.44f;
    const float modelScale = 1.72f / (maxY_ - minY_);
    const float groundY = static_cast<float>(horizon) + projection / depth;

    for (const auto& triangle : triangles_) {
        const int ids[3] = {triangle.a, triangle.b, triangle.c};
        SDL_Vertex screen[3]{};
        bool visible = true;
        for (int i = 0; i < 3; ++i) {
            if (ids[i] < 0 || ids[i] >= static_cast<int>(vertices_.size())) { visible = false; break; }
            const auto& v = vertices_[ids[i]];
            float localX = v.x * modelScale;
            float localY = (v.y - minY_) * modelScale;
            float localZ = v.z * modelScale;
            const float normalizedY = (v.y - minY_) / (maxY_ - minY_);
            const float phase = timeSeconds * (animationMode == 2 ? 5.5f : 2.4f);
            if (animationMode == 1 && normalizedY > 0.38f && normalizedY < 0.78f && localX > 0.08f) {
                // 思考手勢：抬起右臂並隨思考節奏輕微晃動。
                localY += 0.10f + std::sin(phase) * 0.035f;
                localZ += 0.08f + std::cos(phase) * 0.025f;
            } else if (animationMode == 2) {
                // 巡邏步伐：身體上下與前後產生週期性重心變化。
                localY += std::sin(phase) * 0.045f;
                localZ += std::cos(phase) * 0.035f;
            } else if (animationMode == 3) {
                // 休息：緩慢呼吸與低頭姿態。
                localY += std::sin(phase * 0.45f) * 0.018f;
                if (normalizedY > 0.72f) localZ += 0.025f;
            }
            const float vertexDepth = depth + localX * forwardX + localZ * forwardY;
            if (vertexDepth <= 0.2f) { visible = false; break; }
            const float vertexLateral = lateral + localX * rightX + localZ * rightY;
            screen[i].position.x = width * 0.5f + vertexLateral / vertexDepth / std::tan(fov * 0.5f) * width * 0.5f;
            screen[i].position.y = groundY - localY * projection / vertexDepth;
            const Uint8 shade = static_cast<Uint8>(std::clamp(1.15f - depth * 0.045f, 0.35f, 1.0f) * 255.0f);
            screen[i].color = SDL_Color{static_cast<Uint8>(r * shade / 255), static_cast<Uint8>(g * shade / 255), static_cast<Uint8>(b * shade / 255), 245};
        }
        if (visible) SDL_RenderGeometry(renderer, nullptr, screen, 3, nullptr, 0);
    }
}

} // namespace yulin
