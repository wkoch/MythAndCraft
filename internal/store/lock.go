package store

import (
	"context"
	"database/sql"
	"errors"

	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"
)

// ErrInUse means that another server has this world open.
var ErrInUse = errors.New("store: world already open")

// Lock keeps a world for one server at a time: two of them would write over each
// other. It holds a transaction on a small file beside the world, which the
// system lets go of even if the program dies.
func Lock(path string) (unlock func(), err error) {
	db, err := sql.Open("sqlite", path+".lock")
	if err != nil {
		return nil, err
	}
	conn, err := db.Conn(context.Background())
	if err == nil {
		_, err = conn.ExecContext(context.Background(), "BEGIN EXCLUSIVE")
	}
	if err != nil {
		db.Close()
		var se *sqlite.Error
		if errors.As(err, &se) && se.Code()&0xff == sqlite3.SQLITE_BUSY {
			return nil, ErrInUse
		}
		return nil, err
	}
	return func() { conn.Close(); db.Close() }, nil
}
