package uz.sellerflow.ops;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.InetAddress;

/**
 * M-13: /actuator/** (health'dan tashqari, masalan prometheus) faqat loopback yoki ichki (private) tarmoqdan.
 * Reverse proxy ortida RemoteIpValve haqiqiy mijoz IP'sini beradi — internetdan kelgan so'rov 404 oladi.
 */
@Component
public class ActuatorAccessFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String p = request.getServletPath();
        return !p.startsWith("/actuator") || p.equals("/actuator/health") || p.startsWith("/actuator/health/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!isInternal(req.getRemoteAddr())) {
            res.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        chain.doFilter(req, res);
    }

    static boolean isInternal(String ip) {
        if (ip == null || ip.isBlank() || !ip.matches("[0-9a-fA-F:.]+")) return false; // DNS so'rovi qilinmasin
        try {
            InetAddress a = InetAddress.getByName(ip);
            byte[] b = a.getAddress();
            return a.isLoopbackAddress() || a.isSiteLocalAddress()
                    || (b.length == 16 && (b[0] & 0xfe) == 0xfc) // IPv6 ULA fc00::/7
                    // CGNAT 100.64.0.0/10 — Railway ichki tarmog'i (healthcheck). Ommaviy so'rov edge orqali keladi va
                    // X-Real-IP bo'yicha mijoz IP'siga almashtiriladi, shuning uchun bu yerga tushmaydi.
                    || (b.length == 4 && (b[0] & 0xff) == 100 && (b[1] & 0xc0) == 64);
        } catch (Exception e) {
            return false;
        }
    }
}
