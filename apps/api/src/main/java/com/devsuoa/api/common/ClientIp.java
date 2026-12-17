package com.devsuoa.api.common;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Collections;
import java.util.List;
import org.springframework.security.web.util.matcher.IpAddressMatcher;

/**
 * The visitor's IP, for rate limits, group code blocks and the audit log. With forward-headers-strategy
 * native, Tomcat takes the last X-Forwarded-For entry, the address that called Cloud Run, as the remote
 * address and leaves the rest in the header. Through Firebase Hosting the caller is a Google server, and
 * the visitor is the last entry left. Called directly, the caller is the visitor, and whatever is left
 * was sent by them and can be faked.
 */
public final class ClientIp {

    // shortcut: the Google (not Google Cloud) ranges Firebase called dev from in Nov-Dec 2026. From a
    // new range, visitors share Google's IP again; add it from gstatic.com/ipranges/goog.json.
    private static final List<IpAddressMatcher> FIREBASE = List.of(
            new IpAddressMatcher("64.233.160.0/19"),
            new IpAddressMatcher("66.102.0.0/20"),
            new IpAddressMatcher("66.249.64.0/19"),
            new IpAddressMatcher("74.125.0.0/16"),
            new IpAddressMatcher("142.250.0.0/15"),
            new IpAddressMatcher("192.178.0.0/15"));

    private ClientIp() {}

    public static String of(HttpServletRequest request) {
        String caller = request.getRemoteAddr();
        if (FIREBASE.stream().noneMatch(range -> range.matches(caller))) return caller;
        String[] rest = String.join(",", Collections.list(request.getHeaders("X-Forwarded-For"))).split(",", -1);
        String visitor = rest[rest.length - 1].trim();
        return visitor.isEmpty() ? caller : visitor;
    }
}
