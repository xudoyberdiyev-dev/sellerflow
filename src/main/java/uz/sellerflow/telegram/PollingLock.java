package uz.sellerflow.telegram;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.jdbc.datasource.SimpleDriverDataSource;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Properties;

/**
 * LOW: ikkinchi ilova nusxasi (bitta baza, bitta token) bir vaqtda polling qila olmasin — PostgreSQL session
 * advisory lock. Lock alohida, doimiy ulanishda saqlanadi; ulanish uzilsa lock ham bo'shaydi va qayta olinadi.
 * <p>
 * Ulanish Hikari pool'idan <b>olinmaydi</b> — to'g'ridan-to'g'ri JDBC drayver orqali ochiladi (Spring hal qilgan
 * {@code spring.datasource.*} bilan, {@code *_FILE} sirlari ham shu orqali keladi). Aks holda pool'dan bitta ulanish
 * butunlay band bo'lib, Hikari leak-detection "Apparent connection leak" deb yozib turardi.
 */
@Component
public class PollingLock {

    private static final Logger log = LoggerFactory.getLogger(PollingLock.class);
    static final long KEY = 0x5E11_F10A_7E1EL; // «SellerFlow telegram» uchun ixtiyoriy doimiy

    private final DataSource unpooled;
    private Connection conn;
    private boolean warned;

    @Autowired
    public PollingLock(DataSourceProperties props) {
        this(unpooled(props));
    }

    /** Testlar uchun: pool'siz (har chaqiruvda yangi ulanish ochadigan) DataSource bilan. */
    PollingLock(DataSource unpooled) {
        this.unpooled = unpooled;
    }

    /** Pool'siz DataSource: har {@code getConnection()} — drayverdan yangi jismoniy ulanish. */
    static DataSource unpooled(DataSourceProperties props) {
        SimpleDriverDataSource ds = props.initializeDataSourceBuilder().type(SimpleDriverDataSource.class).build();
        Properties p = new Properties(); // URL'dagi parametrlar ustun turadi
        p.setProperty("connectTimeout", "5");
        p.setProperty("loginTimeout", "5");
        p.setProperty("tcpKeepAlive", "true");
        p.setProperty("ApplicationName", "sellerflow-polling-lock");
        ds.setConnectionProperties(p);
        return ds;
    }

    /** Lock shu nusxada bo'lsa — true (kerak bo'lsa oladi). */
    public synchronized boolean ensureHeld() {
        try {
            if (conn != null && conn.isValid(2)) return true;
            close();
            Connection c = unpooled.getConnection();
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery("select pg_try_advisory_lock(" + KEY + ")")) {
                if (rs.next() && rs.getBoolean(1)) {
                    conn = c;
                    if (warned) log.info("Telegram polling lock acquired");
                    warned = false;
                    return true;
                }
            } catch (SQLException e) {
                c.close();
                throw e;
            }
            c.close();
            if (!warned) {
                log.error("Another SellerFlow instance is already polling Telegram (advisory lock busy) — this instance waits");
                warned = true;
            }
            return false;
        } catch (SQLException e) {
            close();
            log.warn("Polling lock check failed: {}", e.getClass().getSimpleName());
            return false;
        }
    }

    @jakarta.annotation.PreDestroy
    public synchronized void close() {
        if (conn == null) return;
        try {
            conn.close(); // session tugashi bilan advisory lock bo'shaydi
        } catch (SQLException ignored) {
            // ulanish allaqachon yopiq
        }
        conn = null;
    }
}
