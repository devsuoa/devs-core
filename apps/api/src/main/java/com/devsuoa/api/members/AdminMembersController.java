package com.devsuoa.api.members;

import java.sql.Array;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** The admin member list. Sign-up lives with the /join pod in this package. */
@RestController
public class AdminMembersController {

    public record Member(
            Long studentId,
            String firstName,
            String lastName,
            String email,
            String university,
            Integer universityYear,
            String gender,
            OffsetDateTime createdAt,
            List<String> degrees,
            List<String> majors) {}

    private final JdbcClient jdbc;

    public AdminMembersController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Every member, newest first, with their degrees and majors. */
    @GetMapping("/api/admin/members")
    List<Member> members() {
        return jdbc.sql("""
                select student_id, first_name, last_name, email, university::text as university, university_year,
                       gender::text as gender, created_at, degrees, majors
                from public.member_registry order by created_at desc
                """)
                .query((rs, n) -> new Member(
                        (Long) rs.getObject("student_id"),
                        rs.getString("first_name"),
                        rs.getString("last_name"),
                        rs.getString("email"),
                        rs.getString("university"),
                        rs.getObject("university_year", Integer.class),
                        rs.getString("gender"),
                        rs.getObject("created_at", OffsetDateTime.class),
                        strings(rs.getArray("degrees")),
                        strings(rs.getArray("majors"))))
                .list();
    }

    private static List<String> strings(Array a) throws SQLException {
        if (a == null) return List.of();
        return Arrays.stream((Object[]) a.getArray()).map(String::valueOf).toList();
    }
}
