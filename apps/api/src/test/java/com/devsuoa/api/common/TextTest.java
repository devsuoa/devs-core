package com.devsuoa.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TextTest {

    @Test
    void namesLoseHiddenCharactersAndLineBreaks() {
        assertThat(Text.oneLine("Bob‮gpj.exe")).isEqualTo("Bobgpj.exe");
        assertThat(Text.oneLine(" Ana​\u0000 Smith\r\nJr\t")).isEqualTo("Ana Smith Jr");
        assertThat(Text.oneLine("​﻿⁦")).isEmpty();
        assertThat(Text.oneLine(null)).isNull();
    }

    @Test
    void realNamesAreUntouched() {
        // Joiners belong to some names and emoji; accents and other scripts stay too.
        assertThat(Text.oneLine("Mehr‌dad")).isEqualTo("Mehr‌dad");
        assertThat(Text.oneLine("Ngāi Tahu Ōtautahi")).isEqualTo("Ngāi Tahu Ōtautahi");
        assertThat(Text.oneLine("李 小龍")).isEqualTo("李 小龍");
    }

    @Test
    void notesKeepTheirLines() {
        assertThat(Text.multiLine("No nuts\r\nVegan‮\u0007")).isEqualTo("No nuts\nVegan");
    }
}
