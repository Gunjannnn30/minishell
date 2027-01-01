#include "minishell/redirection.hpp"

#include "minishell/fd.hpp"

#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

#include <cerrno>
#include <cstring>
#include <iostream>

namespace minishell {

FdGuard::FdGuard(int target_fd) : target_fd_(target_fd) {
    const int duped = ::fcntl(target_fd_, F_DUPFD_CLOEXEC, 3);
    if (duped >= 0) {
        saved_.reset(duped);
        active_ = true;
    }
}

FdGuard::~FdGuard() { restore(); }

void FdGuard::restore() noexcept {
    if (!active_) {
        return;
    }
    while (::dup2(saved_.get(), target_fd_) == -1 && errno == EINTR) {
    }
    saved_.reset();
    active_ = false;
}

bool apply_redirections(const std::vector<ExpandedRedirection>& redirections) {
    constexpr mode_t kDefaultFileMode = S_IRUSR | S_IWUSR | S_IRGRP | S_IROTH; // 0644

    for (const auto& redir : redirections) {
        int flags = 0;
        int target_fd = STDOUT_FILENO;
        mode_t mode = 0;

        switch (redir.kind) {
        case RedirectionKind::In:
            flags = O_RDONLY;
            target_fd = STDIN_FILENO;
            break;
        case RedirectionKind::OutTrunc:
            flags = O_WRONLY | O_CREAT | O_TRUNC;
            target_fd = STDOUT_FILENO;
            mode = kDefaultFileMode;
            break;
        case RedirectionKind::OutAppend:
            flags = O_WRONLY | O_CREAT | O_APPEND;
            target_fd = STDOUT_FILENO;
            mode = kDefaultFileMode;
            break;
        case RedirectionKind::ErrTrunc:
            flags = O_WRONLY | O_CREAT | O_TRUNC;
            target_fd = STDERR_FILENO;
            mode = kDefaultFileMode;
            break;
        case RedirectionKind::ErrAppend:
            flags = O_WRONLY | O_CREAT | O_APPEND;
            target_fd = STDERR_FILENO;
            mode = kDefaultFileMode;
            break;
        }

        if (redir.target.empty()) {
            std::cerr << "minishell: redirection target cannot be empty\n";
            return false;
        }

        int raw_fd = -1;
        do {
            raw_fd = (mode != 0) ? ::open(redir.target.c_str(), flags, mode)
                                 : ::open(redir.target.c_str(), flags);
        } while (raw_fd == -1 && errno == EINTR);

        if (raw_fd < 0) {
            std::cerr << "minishell: " << redir.target << ": " << std::strerror(errno) << '\n';
            return false;
        }

        UniqueFd opened(raw_fd);
        int dup_rc = -1;
        do {
            dup_rc = ::dup2(opened.get(), target_fd);
        } while (dup_rc == -1 && errno == EINTR);

        if (dup_rc < 0) {
            std::cerr << "minishell: dup2 failed for " << redir.target << ": "
                      << std::strerror(errno) << '\n';
            return false;
        }
    }

    return true;
}

} // namespace minishell
