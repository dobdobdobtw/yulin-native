#pragma once

namespace yulin {

class NativeRenderer {
public:
    void setFirstPerson(bool enabled) { firstPerson_ = enabled; }
    bool firstPerson() const { return firstPerson_; }

private:
    bool firstPerson_{true};
};

} // namespace yulin
