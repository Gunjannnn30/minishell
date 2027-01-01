#pragma once

#include <cerrno>
#include <unistd.h>
#include <utility>

namespace minishell {

// RAII wrapper for a POSIX file descriptor.
// Automatically closes the descriptor on destruction, preventing leaks
// across early returns and error paths.
class UniqueFd {
public:
    UniqueFd() noexcept = default;
    explicit UniqueFd(int fd) noexcept : fd_(fd) {}

    ~UniqueFd() { reset(); }

    UniqueFd(const UniqueFd&) = delete;
    UniqueFd& operator=(const UniqueFd&) = delete;

    UniqueFd(UniqueFd&& other) noexcept : fd_(std::exchange(other.fd_, -1)) {}
    UniqueFd& operator=(UniqueFd&& other) noexcept {
        if (this != &other) {
            reset(std::exchange(other.fd_, -1));
        }
        return *this;
    }

    [[nodiscard]] int get() const noexcept { return fd_; }
    [[nodiscard]] bool valid() const noexcept { return fd_ >= 0; }
    explicit operator bool() const noexcept { return valid(); }

    int release() noexcept { return std::exchange(fd_, -1); }

    void reset(int new_fd = -1) noexcept {
        if (fd_ >= 0) {
            while (::close(fd_) == -1 && errno == EINTR) {
            }
        }
        fd_ = new_fd;
    }

private:
    int fd_ = -1;
};

// Saves a standard file descriptor (e.g., STDIN_FILENO, STDOUT_FILENO, STDERR_FILENO)
// and restores it when leaving scope. Used when executing redirections on builtins.
class FdGuard {
public:
    explicit FdGuard(int target_fd);
    ~FdGuard();

    FdGuard(const FdGuard&) = delete;
    FdGuard& operator=(const FdGuard&) = delete;
    FdGuard(FdGuard&&) = delete;
    FdGuard& operator=(FdGuard&&) = delete;

    [[nodiscard]] bool ok() const noexcept { return saved_.valid(); }
    void restore() noexcept;

private:
    int target_fd_;
    UniqueFd saved_;
    bool active_ = false;
};

} // namespace minishell
