package com.devsuoa.api.common;

import java.util.regex.Pattern;

/**
 * Strips characters that make public text show as something else on admin pages: control
 * characters, zero-width spaces and direction overrides (U+202E turns "Bob<U+202E>gpj.exe" into
 * "Bobexe.jpg"). Joiners stay: some languages' names need them.
 */
public final class Text {

    private Text() {}

    private static final Pattern LINE_BREAKS = Pattern.compile("\\r\\n?|[\\u000B\\f\\u0085\\u2028\\u2029]");
    private static final Pattern HIDDEN = Pattern.compile("[\\p{Cc}&&[^\\n\\t]]|[\\u200B\\u2060\\uFEFF\\u202A-\\u202E\\u2066-\\u2069]");
    private static final Pattern SPACES = Pattern.compile("[\\n\\t]+");

    /** For names and other one-line text: line breaks and tabs become one space. */
    public static String oneLine(String s) {
        return s == null ? null : SPACES.matcher(multiLine(s)).replaceAll(" ").strip();
    }

    /** For notes: keeps line breaks (as \n) and tabs. */
    public static String multiLine(String s) {
        return s == null ? null : HIDDEN.matcher(LINE_BREAKS.matcher(s).replaceAll("\n")).replaceAll("").strip();
    }
}
