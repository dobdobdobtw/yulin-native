#pragma once

#include <string>

namespace yulin {

class NativeSave {
public:
    bool load(const std::string&) { return false; }
    bool save(const std::string&) const { return false; }
};

class NativeAudio {
public:
    void playUi() {}
    void playSword() {}
};

} // namespace yulin
