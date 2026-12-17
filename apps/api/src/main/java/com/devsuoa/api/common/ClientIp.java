package com.devsuoa.api.common;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Collections;
import java.util.List;
import org.springframework.security.web.util.matcher.IpAddressMatcher;

/**
 * The visitor's IP, for rate limits, group code blocks and the audit log. Cloud Run adds the address
 * that called it to the end of X-Forwarded-For. Through Firebase Hosting that is a Google server, and
 * the visitor is the entry before it. Called directly, it is the visitor, and anything before it was
 * sent by them and can be faked.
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
        // All the header's lines: reading only the first would miss Google's if it came as a second line.
        String[] hops = String.join(",", Collections.list(request.getHeaders("X-Forwarded-For"))).split(",", -1);
        String caller = hops[hops.length - 1].trim();
        if (caller.isEmpty()) return request.getRemoteAddr();
        try {
            if (FIREBASE.stream().noneMatch(range -> range.matches(caller)) || hops.length == 1) return caller;
        } catch (IllegalArgumentException e) {
            return request.getRemoteAddr(); // not an IP, so not written by Cloud Run
        }
        String visitor = hops[hops.length - 2].trim();
        return visitor.isEmpty() ? caller : visitor;
    }
}
