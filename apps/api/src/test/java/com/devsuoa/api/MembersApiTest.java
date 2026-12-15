package com.devsuoa.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class MembersApiTest extends IntegrationTest {

    static final String BSC = "10000000-0000-4000-8000-000000000001";
    static final String COMP_SCI = "20000000-0000-4000-8000-000000000001";
    static final String SOFT_ENG = "20000000-0000-4000-8000-000000000002";

    @Autowired MockMvc mvc;

    ResultActions join(String email, long studentId, String majorId) throws Exception {
        return mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"%s","first_name":"Test","last_name":"Person","gender":"prefer-not-to-say","university":"UOA",
                 "university_year":1,"upi":"tper1","student_id":%d,
                 "degrees":[{"degree_id":"%s","major_ids":["%s"]}]}
                """.formatted(email, studentId, BSC, majorId)));
    }

    @Test
    void degreesAndMajorsAreListed() throws Exception {
        mvc.perform(get("/api/degrees")).andExpect(status().isOk()).andExpect(jsonPath("$[*].name", hasItem("Bachelor of Science")));
        mvc.perform(get("/api/degrees/" + BSC + "/majors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("Computer Science")))
                .andExpect(jsonPath("$[*].name", not(hasItem("Software Engineering"))));
        mvc.perform(get("/api/degrees/not-a-uuid/majors")).andExpect(status().isBadRequest());
    }

    @Test
    void memberCanJoinOnceAndDegreesAreSaved() throws Exception {
        join("new.member@example.test", 910000001, COMP_SCI).andExpect(status().isCreated());
        assertThat(sql("select upi from public.members where email = 'new.member@example.test'", String.class)).isEqualTo("tper1");
        assertThat(sql("select count(*) from public.student_major where student_id = 910000001", Long.class)).isEqualTo(1L);

        // Same email (any case) or same student id: already a member, nothing changes.
        join("NEW.MEMBER@example.test", 910000099, COMP_SCI)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("already_member"));
        join("someone.else@example.test", 910000001, COMP_SCI)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("already_member"));
        assertThat(sql("select count(*) from public.members where student_id = 910000099", Long.class)).isZero();
    }

    @Test
    void hiddenCharactersAreStrippedFromNames() throws Exception {
        mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"invisible@example.test","first_name":"\\u200b","last_name":"Person","gender":"prefer-not-to-say",
                 "university":"UOA","university_year":1,"student_id":910000301,
                 "degrees":[{"degree_id":"%s","major_ids":["%s"]}]}
                """.formatted(BSC, COMP_SCI)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_name"));

        mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"rlo@example.test","first_name":"Bob\\u202egpj.exe","last_name":"Person","gender":"prefer-not-to-say",
                 "university":"UOA","university_year":1,"student_id":910000302,
                 "degrees":[{"degree_id":"%s","major_ids":["%s"]}]}
                """.formatted(BSC, COMP_SCI)))
                .andExpect(status().isCreated());
        assertThat(sql("select first_name from public.members where student_id = 910000302", String.class))
                .isEqualTo("Bobgpj.exe");
    }

    @Test
    void anOlderMemberStoredWithCapitalsCannotSignUpAgain() throws Exception {
        sql("""
                insert into public.members (email, first_name, last_name, gender, student_id, university_year, university)
                values ('Old.Member@Example.test', 'Old', 'Member', 'female', 910000201, 1, 'UOA') returning 1
                """, Integer.class);

        join("old.member@example.test", 910000202, COMP_SCI)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("already_member"));
        assertThat(sql("select count(*) from public.members where lower(email) = 'old.member@example.test'", Long.class))
                .isEqualTo(1L);
    }

    @Test
    void joinRejectsBadInputAndLeavesNothingHalfWritten() throws Exception {
        // A major the degree doesn't offer: the member row is rolled back too.
        join("bad.combo@example.test", 910000002, SOFT_ENG).andExpect(status().isConflict());
        assertThat(sql("select count(*) from public.members where student_id = 910000002", Long.class)).isZero();

        mvc.perform(post("/api/members").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"not-an-email","first_name":"","last_name":"B","gender":"robot","university":"UOA",
                         "university_year":1,"student_id":910000003,"degrees":[]}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"));
    }
}
